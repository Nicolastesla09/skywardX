/* Schwarzschild black hole background pass (full-screen ray marching).
 * Units: Rs = 1 inside the shader. Disk normal = local +Y. Geodesics use the Binet form
 *   x'' = -1.5 h^2 x / r^5   (h = |x cross v|),   shadow radius b_c = 3*sqrt(3)/2 Rs ~ 2.598 Rs.
 * Disk: thin, Novikov-Thorne-shaped temperature profile, Doppler + gravitational shift (g^4 beaming).
 * Only the emission is tone mapped so the lensed background matches the ordinary sky.
 * Illustrative simulation, not a numerical GRMHD render. */
(function (global) {
  "use strict";

  const VERT = `
    varying vec2 vNdc;
    void main() {
      vNdc = position.xy;
      gl_Position = vec4(position.xy, 0.9999, 1.0);
    }
  `;

  const FRAG = `
    precision highp float;
    uniform sampler2D uMilkyWayMap;
    uniform float uHasMap, uExposure, uGamma, uSteps, uDtK, uDiskI, uDiskT, uDiskOut, uTime, uRs;
    uniform vec3 uCosmicTint, uFloor, uCamPos, uBhPos;
    uniform mat4 uInvProj, uCamWorld;
    uniform mat3 uToDisk, uFromDisk, uSkyInv;
    varying vec2 vNdc;
    const float BC = 2.5980762;

    vec3 bbColor(float Tk) {
      float T = clamp(Tk, 1000.0, 40000.0) / 100.0;
      float r = T <= 66.0 ? 1.0 : clamp(1.292936 * pow(T - 60.0, -0.1332047), 0.0, 1.0);
      float g = T <= 66.0 ? clamp(0.3900816 * log(T) - 0.6318414, 0.0, 1.0)
                          : clamp(1.1298909 * pow(T - 60.0, -0.0755148), 0.0, 1.0);
      float b = T >= 66.0 ? 1.0 : (T <= 19.0 ? 0.0 : clamp(0.5432068 * log(T - 10.0) - 1.1962541, 0.0, 1.0));
      return vec3(r, g, b);
    }

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }
    float vnoise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
                 mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
    }

    vec3 skyCol(vec3 dW, float bOff) {
      vec3 d = normalize(uSkyInv * dW);
      float ra = atan(d.z, d.x);
      vec2 uv = vec2(fract(0.5 - ra / 6.2831853), 0.5 + asin(clamp(d.y, -0.9995, 0.9995)) / 3.1415927);
      vec3 c = uHasMap > 0.5 ? pow(texture2D(uMilkyWayMap, uv, 0.3 + 2.2 * exp(-bOff * 0.5)).rgb, vec3(uGamma)) * uExposure * uCosmicTint
                             : vec3(0.015, 0.026, 0.058);
      return c + uFloor;
    }

    vec3 bendToward(vec3 d, vec3 c, float a) {
      vec3 p = c - d * dot(c, d);
      float l = length(p);
      return l < 1e-6 ? d : normalize(d * cos(a) + p / l * sin(a));
    }

    void main() {
      vec4 v = uInvProj * vec4(vNdc, 1.0, 1.0);
      v /= v.w;
      vec3 dW = normalize(mat3(uCamWorld) * normalize(v.xyz));
      vec3 o = uToDisk * ((uCamPos - uBhPos) / uRs);
      vec3 d = uToDisk * dW;
      float b = length(cross(o, d));
      float tca = -dot(o, d);
      float r0 = length(o);
      float RIN = max(uDiskOut * 1.4, 24.0);
      vec3 em = vec3(0.0);
      float trans = 1.0;
      bool cap = false;
      vec3 outD = d;

      if (r0 > RIN && (tca < 0.0 || b > RIN)) {
        // far from the hole and not heading into the integration sphere: weak-field deflection only
        if (tca > 0.0) outD = bendToward(d, -o, 2.0 / b + 2.9452 / (b * b));
      } else {
        vec3 pos = o;
        if (r0 > RIN) pos = o + d * (tca - sqrt(RIN * RIN - b * b));
        vec3 vel = d;
        float h2 = b * b;
        float aOut = (r0 > RIN ? 2.0 : 1.0) / max(b, 0.05) * (1.0 - sqrt(max(0.0, 1.0 - b * b / (RIN * RIN))));
        for (int i = 0; i < 160; i++) {
          float r2 = dot(pos, pos);
          float r = sqrt(r2);
          if (float(i) >= uSteps) { cap = r < 1.6; break; }
          if (r < 1.0) { cap = true; break; }
          if (r > RIN * 1.001 && dot(pos, vel) > 0.0) break;
          float dt = clamp(0.09 * r * uDtK, 0.03 * uDtK, 2.5);
          vec3 prev = pos;
          vel += -1.5 * h2 * pos / (r2 * r2 * r) * dt;
          pos += vel * dt;
          if (uDiskI > 0.0 && prev.y * pos.y < 0.0) {
            vec3 hp = mix(prev, pos, prev.y / (prev.y - pos.y));
            float rh = length(hp.xz);
            if (rh > 3.0 && rh < uDiskOut) {
              float x = 3.0 / rh;
              float flux = x * x * x * (1.0 - sqrt(x));
              float beta = sqrt(0.5 / (rh - 1.0));
              vec3 vphi = normalize(vec3(-hp.z, 0.0, hp.x));
              float g = sqrt(1.0 - 1.0 / rh) * sqrt(1.0 - beta * beta) / (1.0 - beta * dot(vphi, -normalize(vel)));
              float ang = -uTime * 0.6 * pow(rh, -1.5) * 8.0;
              vec2 rot = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * hp.xz;
              float streak = 0.55 + 0.45 * vnoise(rot * 1.3) * vnoise(rot * 4.1 + 7.0);
              float T = uDiskT * pow(x, 0.75) * pow(max(1.0 - sqrt(x), 0.0), 0.25) * 1.6 * g;
              float fn = flux * 20.0;
              float a = clamp(pow(fn, 1.2) * 0.9 * streak, 0.0, 0.94) * smoothstep(uDiskOut, uDiskOut * 0.7, rh);
              em += trans * bbColor(T) * pow(fn, 1.4) * pow(g, 4.0) * uDiskI * streak * 1.7 * smoothstep(uDiskOut, uDiskOut * 0.7, rh);
              trans *= 1.0 - a;
            }
          }
        }
        outD = bendToward(normalize(vel), -pos, aOut);
      }

      if (uDiskI > 0.0) em += trans * bbColor(uDiskT * 0.8) * uDiskI * 0.9 * exp(-abs(b - BC) * 14.0);
      vec3 bg = cap ? vec3(0.0) : skyCol(uFromDisk * outD, abs(b - BC)) * 0.5;
      gl_FragColor = vec4((1.0 - exp(-em * 1.2)) + trans * bg, 1.0);
    }
  `;

  global.SkyBlackHoleShaders = { VERT, FRAG };
})(window);
