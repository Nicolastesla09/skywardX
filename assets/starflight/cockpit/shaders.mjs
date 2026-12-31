// SKY-243: the cockpit's own light. GLSL 3, drawn by cabin.mjs with RawShaderMaterial.
// Units: a surface of colour 1 under irradiance 1 shows radiance 1; the composite applies the sky's tone curve.
export const MATS_MAX = 24, LEDS = 32, LAMPS = 4;

const HEAD = "precision highp float;\nprecision highp int;\nprecision highp sampler2DArray;\n";

// the openings, shared by the reflections and by the sun when there is no shadow map
const PANES = `
uniform vec3 uPaneO[4], uPaneR[4], uPaneU[4], uPaneN[4];
uniform vec3 uEdge[16];          // per pane: bottom, right, top, left as (a, b, c): distance = a x + b y - c
uniform float uPaneRad[4];
float paneSdf(int i, vec2 q){
  int k = i * 4;
  float d0 = dot(uEdge[k].xy, q) - uEdge[k].z, d1 = dot(uEdge[k+1].xy, q) - uEdge[k+1].z;
  float d2 = dot(uEdge[k+2].xy, q) - uEdge[k+2].z, d3 = dot(uEdge[k+3].xy, q) - uEdge[k+3].z;
  float r = uPaneRad[i];
  vec2 d = vec2(max(d1, d3), max(d0, d2)) + r;
  return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r;
}
// how much of a cone from p towards dir passes through opening i
float through(int i, vec3 p, vec3 dir, float spread){
  float down = dot(dir, uPaneN[i]);
  if (down > -.02) return 0.;
  float t = dot(uPaneO[i] - p, uPaneN[i]) / down;
  if (t <= 0.) return 0.;
  vec3 h = p + dir * t - uPaneO[i];
  float soft = .002 + spread * t;
  return 1. - smoothstep(-soft, soft, paneSdf(i, vec2(dot(h, uPaneR[i]), dot(h, uPaneU[i]))));
}`;

export const VERT = `
in vec3 position;
in vec3 normal;
in vec2 uv1;
in vec2 uv0;
in vec3 attr;                    // material, wear, tag
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
out vec3 vPos, vNrm, vObj, vObjN;
out vec2 vLm, vUv;
out float vWear;
flat out int vMat, vTag;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.);
  vPos = w.xyz;
  vNrm = mat3(modelMatrix) * normal;
  vObj = position; vObjN = normal;
  vLm = uv1; vUv = uv0;
  vMat = int(attr.x + .5); vWear = attr.y / 255.; vTag = int(attr.z + .5);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

export const FRAG = HEAD + `
in vec3 vPos, vNrm, vObj, vObjN;
in vec2 vLm, vUv;
in float vWear;
flat in int vMat, vTag;
out vec4 outColor;
uniform vec3 cameraPosition;
uniform mat4 modelMatrix;
uniform sampler2D uLm1, uLm2, uLabels;
uniform sampler2DArray uDetail;
uniform vec3 uScale1, uScale2;
uniform vec3 uSky[4];            // radiance seen through each opening
uniform vec3 uBounce;            // sunlight that has bounced about, per unit of the openings' maps
uniform vec4 uBounceW;
uniform vec3 uLampCol, uGlow, uScreenCol, uAmbient;
uniform vec3 uSunDir, uSunCol;
uniform vec4 uMatC[${MATS_MAX}];  // colour, roughness
uniform vec4 uMatP[${MATS_MAX}];  // metalness, detail layer, detail strength, -
uniform float uLed[${LEDS}];
uniform int uHover;
uniform float uBack, uTime;
uniform vec3 uLampP[${LAMPS}], uLampN[${LAMPS}];
uniform float uLampS[${LAMPS}];
#ifdef SHADOWS
uniform highp sampler2D uShadow;
uniform mat4 uShadowMat;
uniform float uShadowTexel;
#endif
${PANES}

const vec2 POISSON[12] = vec2[12](vec2(-.326,-.406), vec2(-.840,-.074), vec2(-.696,.457), vec2(-.203,.621), vec2(.962,-.195), vec2(.473,-.480),
  vec2(.519,.767), vec2(.185,-.893), vec2(.507,.064), vec2(.896,.412), vec2(-.322,-.933), vec2(-.792,-.598));

float sunSeen(vec3 p, vec3 n){
#ifdef SHADOWS
  vec4 q = uShadowMat * vec4(p + n * .006, 1.);
  vec3 s = q.xyz / q.w * .5 + .5;
  if (s.x <= 0. || s.y <= 0. || s.x >= 1. || s.y >= 1. || s.z >= 1.) return 0.;
  float z = s.z - .0009, lit = 0.;
  for (int i = 0; i < 12; i++) {
    vec2 at = (s.xy + POISSON[i] * uShadowTexel * 2.6) / uShadowTexel - .5;
    vec2 f = fract(at);
    vec2 base = (floor(at) + .5) * uShadowTexel;
    float a = step(z, texture(uShadow, base).r), b = step(z, texture(uShadow, base + vec2(uShadowTexel, 0.)).r);
    float c = step(z, texture(uShadow, base + vec2(0., uShadowTexel)).r), d = step(z, texture(uShadow, base + vec2(uShadowTexel)).r);
    lit += mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }
  return lit / 12.;
#else
  float lit = 0.;
  for (int i = 0; i < 4; i++) lit += through(i, p, uSunDir, .012);
  return min(lit, 1.);
#endif
}

// three projections of the small relief, along the piece's own axes
void relief(float layer, float tile, inout vec3 n, vec3 on, out float grain){
  vec3 w = pow(abs(on), vec3(4.)); w /= w.x + w.y + w.z;
  vec3 p = vObj / tile;
  vec4 x = texture(uDetail, vec3(p.zy, layer)), y = texture(uDetail, vec3(p.xz, layer)), z = texture(uDetail, vec3(p.xy, layer));
  grain = x.b * w.x + y.b * w.y + z.b * w.z;
  vec2 a = x.rg * 2. - 1., b = y.rg * 2. - 1., c = z.rg * 2. - 1.;
  vec3 bend = vec3(0., a.y, a.x) * w.x + vec3(b.x, 0., b.y) * w.y + vec3(c.x, c.y, 0.) * w.z;
  n += mat3(modelMatrix) * bend;
}

float D_GGX(float nh, float a){ float a2 = a * a, d = nh * nh * (a2 - 1.) + 1.; return a2 / (3.14159 * d * d + 1e-7); }

void main(){
  int m = vMat;
  vec4 mc = uMatC[m], mp = uMatP[m];
  vec3 albedo = mc.rgb;
  float rough = mc.a, metal = mp.x, alpha = 1.;
  vec3 N = normalize(vNrm);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(cameraPosition - vPos);
  vec3 ON = normalize(vObjN);

#ifdef DECAL
  vec4 ink = texture(uLabels, vUv, -.35);
  alpha = ink.a;
  if (alpha < .004) discard;
  albedo = ink.rgb * ink.rgb;
  if (m == 12) albedo = mc.rgb;
#endif

  float grain = .5;
  float tile = mp.y < .5 ? .11 : (mp.y < 1.5 ? .075 : .09);
  vec3 Nd = N;
  relief(mp.y, tile, Nd, ON, grain);
  Nd = normalize(mix(N, normalize(Nd), mp.z));
  if (mp.z > 0.) N = Nd;
  albedo *= 1. + (grain - .5) * .22 * mp.z;
  rough = clamp(rough + (grain - .5) * .18, .06, 1.);

  // yellow and black safety stripes, smoothed to the pixel
  if (m == 8) {
    float s = (vObj.x + vObj.y * .956 - vObj.z * .292) * 58.;
    float f = fwidth(s) * .9;
    float black = smoothstep(.5 - f, .5 + f, abs(fract(s) - .5) * 2.);
    albedo = mix(albedo, vec3(.008), black);
  }
  // wear: bare and smoother where hands go; a little dust where they never do
  float worn = smoothstep(.30, .62, vWear * (grain * 1.5 - .15));
  if (worn > 0.) {
    albedo = mix(albedo, max(albedo * 1.6, vec3(.16, .155, .15)), worn * .75);
    rough = mix(rough, .24, worn);
    metal = mix(metal, .85, worn * .8);
  }
  if (vWear < .01 && m != 12 && m != 11) {
    float up = max(N.y, 0.);
    albedo += vec3(.004, .0037, .0033) * up * up * up * (1. - smoothstep(.45, .75, grain));
  }
  // small round edges must not sparkle
  vec3 dx = dFdx(N), dy = dFdy(N);
  rough = sqrt(min(1., rough * rough + min(.22, (dot(dx, dx) + dot(dy, dy)) * .6)));

  vec3 a = texture(uLm1, vLm).rgb, b = texture(uLm2, vLm).rgb;
  a = a * a * uScale1; b = b * b * uScale2;        // front, left, right | top, lamps, screens
  vec3 E = uSky[0] * a.r + uSky[1] * a.g + uSky[2] * a.b + uSky[3] * b.r
         + uLampCol * b.g + uScreenCol * b.b
         + uBounce * dot(uBounceW, vec4(a, b.r)) + uAmbient * (.25 + a.r + a.g + a.b + b.r);

  float sun = 0.;
  float nl = dot(N, uSunDir);
  if (nl > 0. && uSunCol.g > 0.) sun = sunSeen(vPos, normalize(vNrm) * (gl_FrontFacing ? 1. : -1.));

  float nv = max(dot(N, V), 1e-3);
  vec3 F0 = mix(vec3(.04), albedo, metal);
  vec3 F = F0 + (max(vec3(1. - rough), F0) - F0) * pow(1. - nv, 5.);
  vec3 diff = albedo * (1. - metal);
  vec3 col = diff * E * (1. - F * .5);

  if (sun > 0.) {
    vec3 H = normalize(V + uSunDir);
    float nh = max(dot(N, H), 0.), al = max(rough * rough, .025);
    float k = al * .5, vis = .25 / ((nl * (1. - k) + k) * (nv * (1. - k) + k));
    vec3 Fs = F0 + (1. - F0) * pow(1. - max(dot(V, H), 0.), 5.);
    col += uSunCol * sun * nl * (diff + min(vec3(6.), D_GGX(nh, al) * vis * Fs));
    // cloth and soft covers catch a low sun along their edges
    if (m == 4 || m == 14) col += uSunCol * sun * albedo * pow(1. - nv, 3.) * .45;
  }

  // what a polished face mirrors: the openings, the lamps, else the dim room
  vec3 R = reflect(-V, N);
  float spread = rough * rough * .9 + .01;
  vec3 env = vec3(0.);
  float open = 0.;
  for (int i = 0; i < 4; i++) {
    float c = through(i, vPos, R, spread);
    env += uSky[i] * c * .55;
    open += c;
  }
  // a crevice sees less of the windows than an open face
  float seen = clamp((a.r + a.g + a.b + b.r + b.g * .4) * 3.2, 0., 1.);
  env = env * seen + E * (1. - min(open, 1.)) * .55;
  for (int i = 0; i < ${LAMPS}; i++) {
    vec3 to = uLampP[i] - vPos;
    float d2 = dot(to, to);
    vec3 L = to * inversesqrt(d2);
    float face = max(dot(-L, uLampN[i]), 0.);
    float size = uLampS[i] / d2;
    float cone = spread * spread * 1.4 + size;
    float lobe = exp(-max(0., 1. - dot(R, L)) / cone) * min(1., size / cone);
    env += uGlow * lobe * face * 3.2 * seen;
  }
  float fa = 1. - rough;
  col += env * F * (.25 + .75 * fa * fa);

  // lamps, indicator lights and what glows by itself
  if (m == 11) col = albedo * (.02 + uGlow.r * 2.6) * (.75 + .25 * max(dot(N, V), 0.));
  if (m == 12) {
    float lv = uLed[vTag < ${LEDS} ? vTag : 0];
    vec3 hue = vTag == 10 ? vec3(.12, .85, .32) : vec3(1., .46, .06);
    col = vec3(.012, .009, .006) + col * .5 + hue * lv * (1.3 + 1.4 * pow(nv, 3.));
  }
  if (vTag >= 24) {
    float on = vTag == uHover ? 1. : 0.;
    col += vec3(1., .55, .10) * on * (.05 + .35 * pow(1. - nv, 2.));
    if (m == 10) col += vec3(.012, .008, .004) * (1. + on * 6.);
  }
#ifdef DECAL
  // engraved lettering is lit from behind, printed plates are not
  if (m == 18) col += albedo * vec3(1., .82, .58) * uBack * (vTag >= 24 && vTag == uHover ? 5. : 1.);
  if (vTag >= 24 && vTag == uHover) col += vec3(.5, .28, .05);
#endif
  outColor = vec4(col * alpha, alpha);
}`;

export const DEPTH_VERT = `
in vec3 position;
uniform mat4 modelViewMatrix, projectionMatrix;
void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
export const DEPTH_FRAG = HEAD + `out vec4 o; void main(){ o = vec4(1.); }`;

// a display: what the canvas holds, pushed up so that the tone curve gives it back as painted
export const SCREEN_VERT = `
in vec3 position; in vec3 normal; in vec2 uv;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
out vec2 v; out vec3 vPos, vNrm;
void main(){ v = uv; vec4 w = modelMatrix * vec4(position, 1.); vPos = w.xyz; vNrm = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`;
export const SCREEN_FRAG = HEAD + `
in vec2 v; in vec3 vPos, vNrm; out vec4 o;
uniform vec3 cameraPosition, uSunDir, uSunCol, uPlanet;
uniform sampler2D uMap;
uniform float uExpo, uDim, uHot;
vec3 untone(vec3 y){
  y = min(y, vec3(.955));
  vec3 a = 2.51 - 2.43 * y, b = .03 - .59 * y, c = -.14 * y;
  return (-b + sqrt(b * b - 4. * a * c)) / (2. * a);
}
void main(){
  vec3 c = texture(uMap, v).rgb;
  vec3 x = untone(pow(c, vec3(2.2))) / uExpo * uDim;
  vec3 N = normalize(vNrm), V = normalize(cameraPosition - vPos);
  float glare = pow(max(dot(reflect(-V, N), uSunDir), 0.), 40.);
  vec2 e = abs(v - .5) * 2.;
  x += uSunCol * glare * .05 + uPlanet * .006 * (1. - v.y) + vec3(.35, .2, .05) * uHot * smoothstep(.96, 1., max(e.x, e.y));
  o = vec4(x, 1.);
}`;

// soft light round a lamp
export const GLOW_VERT = `
in vec3 position; in vec2 uv; in float size;
uniform mat4 viewMatrix, projectionMatrix;
out vec2 v;
void main(){ v = uv * 2. - 1.; vec4 p = viewMatrix * vec4(position, 1.); p.xy += v * size; p.z += .06; gl_Position = projectionMatrix * p; }`;
export const GLOW_FRAG = HEAD + `
in vec2 v; out vec4 o; uniform vec3 uLampCol;
void main(){ float r = dot(v, v); o = vec4(uLampCol * (exp(-r * 9.) * .35 + exp(-r * 3.) * .06) * max(0., 1. - r), 0.); }`;

// the panes: drawn after the composite, straight onto the picture, only where nothing stands in front
export const GLASS_VERT = `
in vec3 position; in vec2 uv;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
out vec3 vPos; out vec2 vEdge;
void main(){ vec4 w = modelMatrix * vec4(position, 1.); vPos = w.xyz; vEdge = uv; gl_Position = projectionMatrix * viewMatrix * w; }`;
export const GLASS_FRAG = HEAD + `
in vec3 vPos; in vec2 vEdge; out vec4 o;
uniform vec3 cameraPosition, uN, uR, uU, uSunDir, uSunCol, uSkyHere, uLampCol;
uniform sampler2D uCover, uMap0, uMap1, uMap2;
uniform sampler2DArray uDetail;
uniform vec3 uScrO[3], uScrR[3], uScrU[3];
uniform vec2 uRes;
uniform vec3 uLampP[${LAMPS}]; uniform vec2 uLampH[${LAMPS}]; uniform float uLampS[${LAMPS}];
uniform float uDim;
void main(){
  float cover = texture(uCover, gl_FragCoord.xy / uRes).a;
  if (cover > .995) discard;
  vec3 V = normalize(vPos - cameraPosition);
  vec3 col = vec3(0.);
  // two sheets, each mirrors a little of the room
  for (int sheet = 0; sheet < 2; sheet++) {
    vec3 n = normalize(uN + (sheet == 1 ? uR * .012 - uU * .006 : vec3(0.)));
    vec3 p = vPos - uN * (.016 * float(sheet));
    vec3 R = reflect(V, n);
    for (int i = 0; i < 3; i++) {
      vec3 sn = cross(uScrR[i], uScrU[i]);
      float len = length(sn); sn /= len;
      float down = dot(R, sn);
      if (down > -.02) continue;
      float t = dot(uScrO[i] - p, sn) / down;
      vec3 h = p + R * t - uScrO[i];
      vec2 q = vec2(dot(h, uScrR[i]) / dot(uScrR[i], uScrR[i]), dot(h, uScrU[i]) / dot(uScrU[i], uScrU[i]));
      float in_ = smoothstep(.56, .46, abs(q.x - .5)) * smoothstep(.58, .46, abs(q.y - .5));
      if (in_ <= 0. || t <= 0.) continue;
      vec3 s = i == 0 ? textureLod(uMap0, q, 3.).rgb : i == 1 ? textureLod(uMap1, q, 3.).rgb : textureLod(uMap2, q, 3.).rgb;
      col += s * in_ * .055 * uDim;
    }
    for (int i = 0; i < ${LAMPS}; i++) {
      if (uLampS[i] <= 0.) continue;
      vec3 to = uLampP[i] - p;
      float along = dot(to, R);
      if (along <= 0.) continue;
      vec3 miss = to - R * along;
      vec2 d = vec2(length(miss.xz) / uLampH[i].x, abs(miss.y) / uLampH[i].y);
      col += uLampCol * .009 * exp(-dot(d, d));
    }
  }
  // the edge of the pane: a thin pale line that the outside light catches
  float edge = vEdge.x;
  float line = 1. - smoothstep(.04, .21, abs(edge - .42)) + .35 * (1. - smoothstep(0., .12, abs(edge - .85)));
  col += (vec3(.012, .013, .014) + uSkyHere * .035) * line;
  // wiped smears show only against a low sun
  float toSun = max(dot(V, uSunDir), 0.);
  if (toSun > .6 && uSunCol.g > 0.) {
    vec2 q = vec2(dot(vPos, uR), dot(vPos, uU));
    float smear = texture(uDetail, vec3(q * 1.7 + vec2(q.y, -q.x) * .6, 0.)).b * texture(uDetail, vec3(q * .55, 1.)).b;
    col += uSunCol * pow(toSun, 9.) * (.012 + .05 * smoothstep(.22, .42, smear));
  }
  o = vec4(col * (1. - cover), 0.);
}`;

export const FULL_VERT = `
in vec3 position; out vec2 v;
void main(){ v = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`;
// the sky's own tone curve (assets/films/kit.js), with its exposure and vignette
export const FULL_FRAG = HEAD + `
in vec2 v; out vec4 o;
uniform sampler2D uPic;
uniform float uExpo, uAsp;
vec3 tone(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
void main(){
  vec4 s = texture(uPic, v);
  if (s.a <= 0.) discard;
  vec3 c = s.rgb / s.a * uExpo;
  vec2 q = (v - .5) * vec2(min(uAsp, 1.5), 1.);
  c *= 1. - .22 * smoothstep(.35, 1.05, length(q));
  float mx = max(c.r, max(c.g, c.b)) + 1e-5;
  c = mix(tone(c), c / mx * tone(vec3(mx)).r, .62 * smoothstep(7., .8, mx));
  c = pow(c, vec3(1. / 2.2));
  float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5;
  c += n / 255.;
  o = vec4(c * s.a, s.a);
}`;
