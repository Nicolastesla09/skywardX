/* Schwarzschild black hole lensing pass (O(1) 1D Nonlinear LUT + Thin Novikov-Thorne Disk).
 * Units: Rs = 1 inside shader. Critical photon sphere r_ph = 1.5 Rs, shadow radius b_crit = 3*sqrt(3)/2 Rs ~ 2.598 Rs.
 * Geodesics pre-integrated via Binet equation and sampled nonlinearly in ln(b - b_crit) from uDeflectLut (RG16 packed).
 * Multi-wavelength (HI 21cm, Planck CMB, ROSAT X-Ray, Fermi Gamma) & Hawking radiation glow supported. */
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
    uniform sampler2D uDeflectLut;
    uniform sampler2D uSpecTex;
    uniform float uHasMap, uHasLut, uHasSpecTex, uLutLogMin, uLutLogMax, uLutMaxPhi;
    uniform float uExposure, uGamma, uSteps, uDtK, uDiskI, uDiskT, uDiskOut, uTime, uRs;
    uniform float uHawkingGlow, uSpecOn, uSpecEnergy, uNightVision;
    uniform vec3 uCosmicTint, uFloor, uCamPos, uBhPos;
    uniform mat4 uInvProj, uCamWorld;
    uniform mat3 uToDisk, uFromDisk, uSkyInv;
    varying vec2 vNdc;
    const float BC = 2.5980762;
    const float PI = 3.14159265359;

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

    vec3 eqLocalToGal(vec3 d) {
      vec3 ic = vec3(d.x, d.z, d.y);
      return normalize(vec3(
        -0.05487556 * ic.x - 0.87343709 * ic.y - 0.48383502 * ic.z,
         0.49410943 * ic.x - 0.44482963 * ic.y + 0.74698224 * ic.z,
        -0.86766615 * ic.x - 0.19807637 * ic.y + 0.45598378 * ic.z
      ));
    }

    vec3 evalSpecBand(vec3 dLocal, vec2 uv) {
      vec3 g = eqLocalToGal(dLocal);
      float glon = atan(g.y, g.x);
      float glat = asin(clamp(g.z, -0.9999, 0.9999));
      float plane = exp(-pow(glat / 0.11, 2.0));
      float bulge = exp(-pow(glat / 0.24, 2.0) - pow(abs(glon) / 0.38, 2.0));
      float s1 = vnoise(vec2(glon * 4.0, glat * 7.0) + 1.3);
      float s2 = vnoise(vec2(glon * 11.0, glat * 15.0) + 5.7);

      // HI 21 cm cold gas (-6..-4.1)
      vec3 hi21Col = mix(vec3(0.01, 0.03, 0.07), vec3(0.18, 0.62, 0.96), clamp(plane * (0.55 + 0.55 * s1) + 0.14 * s2 * exp(-abs(glat) * 2.5), 0.0, 1.0));
      hi21Col += vec3(0.95, 0.55, 0.18) * pow(clamp(plane * s1, 0.0, 1.0), 2.2) * 0.75;

      // Planck CMB (-4.1..-1.5)
      float dip = dot(g, normalize(vec3(-0.07, -0.66, 0.75)));
      float cnoise = 0.45 * vnoise(vec2(glon * 5.0, glat * 5.0) + 2.1) + 0.35 * vnoise(vec2(glon * 13.0, glat * 13.0) + 8.4) + 0.20 * s2;
      vec3 cmbHot = mix(vec3(0.08, 0.32, 0.78), mix(vec3(0.92, 0.78, 0.36), vec3(0.86, 0.26, 0.10), clamp((cnoise - 0.52) * 2.4, 0.0, 1.0)), clamp(cnoise * 1.15 + dip * 0.08, 0.0, 1.0));

      // X-Ray ROSAT / eROSITA (1.5..6.0)
      float spur = exp(-pow((glon - 0.52) / 0.42, 2.0)) * smoothstep(-0.1, 0.85, glat);
      vec3 xrayCol = vec3(0.02, 0.03, 0.08) + vec3(0.15, 0.72, 0.95) * (0.25 * s2 + 0.85 * spur * (0.6 + 0.4 * s1)) + vec3(0.75, 0.48, 0.98) * pow(clamp(bulge * s1, 0.0, 1.0), 1.4);

      // Gamma Fermi-LAT + twin Fermi Bubbles (6.0..12.0)
      float bubbleAxis = pow(abs(glon) / 0.38, 2.0) + pow((abs(glat) - 0.44) / 0.44, 2.0);
      float bubbles = exp(-pow(max(0.0, bubbleAxis - 0.15) * 1.4, 2.0)) * smoothstep(0.05, 0.25, abs(glat));
      vec3 gammaCol = vec3(0.02, 0.01, 0.05) + vec3(0.95, 0.22, 0.45) * bubbles * (0.65 + 0.35 * s1) + vec3(1.0, 0.72, 0.24) * pow(clamp(plane * (0.6 + 0.4 * s2) + bulge * 0.8, 0.0, 1.0), 1.3);

      float e = uSpecEnergy;
      vec3 bandCol = e < -4.1 ? hi21Col : (e < -1.5 ? cmbHot : (e < 6.0 ? xrayCol : gammaCol));
      if (uHasSpecTex > 0.5) {
        vec2 guv = vec2(fract(0.5 - glon / 6.2831853), 0.5 + glat / 3.1415927);
        bandCol = mix(bandCol, texture2D(uSpecTex, guv).rgb, 0.82);
      }
      return bandCol;
    }

    vec3 skyCol(vec3 dW, float bOff) {
      vec3 d = normalize(uSkyInv * dW);
      float ra = atan(d.z, d.x);
      vec2 uv = vec2(fract(0.5 - ra / 6.2831853), 0.5 + asin(clamp(d.y, -0.9995, 0.9995)) / PI);
      vec3 c = uHasMap > 0.5 ? pow(texture2D(uMilkyWayMap, uv, 0.3 + 2.2 * exp(-bOff * 0.5)).rgb, vec3(uGamma)) * uExposure * uCosmicTint
                             : vec3(0.015, 0.026, 0.058);
      if (uSpecOn > 0.5 && (uSpecEnergy < -1.5 || uSpecEnergy > 1.5)) {
        float edgeVis = 1.0 - smoothstep(1.1, 1.6, abs(uSpecEnergy));
        c = mix(c, evalSpecBand(d, uv), clamp(edgeVis, 0.0, 1.0));
      }
      return c + uFloor;
    }

    float lookupLutPhi(float b) {
      float eps = max(1e-4, b - BC);
      float s = log(eps);
      float t = clamp((s - uLutLogMin) / max(0.0001, uLutLogMax - uLutLogMin), 0.0, 1.0);
      vec4 p = texture2D(uDeflectLut, vec2(t, 0.5));
      float norm = (p.r * 255.0 * 256.0 + p.g * 255.0) / 65535.0;
      return norm * uLutMaxPhi;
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

      // Fast O(1) path via 1D Nonlinear LUT outside the accretion disk envelope (120 FPS ring sharpness)
      if (uHasLut > 0.5 && (uDiskI <= 0.001 || b > uDiskOut * 1.15)) {
        if (tca > 0.0) {
          if (b <= BC) {
            cap = true;
          } else {
            float dphi = (b - BC) > 120.0 ? (2.0 / b + 2.94524 / (b * b)) : lookupLutPhi(b);
            outD = bendToward(d, -o, dphi);
          }
        }
      } else if (r0 > RIN && (tca < 0.0 || b > RIN)) {
        if (tca > 0.0) outD = bendToward(d, -o, 2.0 / b + 2.94524 / (b * b));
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
      if (uHawkingGlow > 0.001) {
        em += vec3(0.45, 0.88, 1.0) * uHawkingGlow * 1.35 * exp(-abs(b - BC) * 9.0);
      }
      vec3 bg = cap ? vec3(0.0) : skyCol(uFromDisk * outD, abs(b - BC)) * 0.5;
      vec3 finalCol = (1.0 - exp(-em * 1.2)) + trans * bg;
      if (uNightVision > 0.5) {
        float lum = dot(finalCol, vec3(0.299, 0.587, 0.114));
        finalCol = vec3(lum * 1.05, lum * 0.12, lum * 0.12);
      }
      gl_FragColor = vec4(finalCol, 1.0);
    }
  `;

  global.SkyBlackHoleShaders = { VERT, FRAG };
})(window);
