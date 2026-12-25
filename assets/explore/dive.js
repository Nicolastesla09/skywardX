/* SKY-163: down through a planet, and down into an ice moon's ocean. The depths, temperatures and pressures come from published
   models (see the sources box on the page). What the walls look like is an ILLUSTRATION: nobody has ever seen them. */
(function () {
  "use strict";
  const T = window.THREE;
  /* mat: a,b rock colours; crack glowing seams; heat overall glow; liquid; crystal; ice. km = bottom of the layer */
  const ROCK = {
    crust: { a: [.155, .118, .092], b: [.045, .040, .038], crack: 0, heat: 0 }, basalt: { a: [.17, .085, .055], b: [.05, .028, .022], crack: 0, heat: 0 },
    upper: { a: [.085, .092, .042], b: [.034, .024, .014], crack: 1.5, heat: .03 }, lower: { a: [.20, .09, .045], b: [.07, .025, .015], crack: 1.9, heat: .10 }, melt: { a: [.34, .12, .04], b: [.12, .03, .01], crack: 2.6, heat: .34 },
    liquid: { a: [.5, .4, .3], b: [.3, .2, .1], crack: 1, heat: .8, liquid: 1 }, solid: { a: [.20, .175, .145], b: [.07, .055, .042], crack: .25, heat: .10, crystal: 1 },
    ice: { a: [.50, .72, .86], b: [.10, .27, .42], crack: 0, heat: 0, ice: 1 },
  };
  const L = (vi, en) => ({ vi, en });
  const BODIES = {
    earth: { name: L("Trái Đất", "Earth"), R: 6371, layers: [
      { n: L("Vỏ", "Crust"), km: 35, T: [15, 600], P: [0, 1], g: [9.81, 9.83], m: ROCK.crust, s: 9, c: "#8a7a68", t: L("Đá granit và bazan. Lỗ khoan sâu nhất của con người, Kola, chỉ tới 12,3 km.", "Granite and basalt. The deepest hole ever drilled, Kola, stops at 12.3 km.") },
      { n: L("Lớp phủ trên", "Upper mantle"), km: 660, T: [600, 1600], P: [1, 24], g: [9.83, 10.0], m: ROCK.upper, s: 13, c: "#8c5a2b", t: L("Đá peridotit xanh ô liu. Vẫn là đá rắn, nhưng chảy chậm vài centimet mỗi năm.", "Olive-green peridotite. Solid rock, yet it creeps a few centimetres a year.") },
      { n: L("Lớp phủ dưới", "Lower mantle"), km: 2891, T: [1600, 3700], P: [24, 136], g: [10.0, 10.68], m: ROCK.lower, s: 14, c: "#c2571f", t: L("Khoáng vật bridgmanit bị nén chặt. Đây là phần lớn nhất của Trái Đất.", "Tightly packed bridgmanite. This is the largest part of the Earth.") },
      { n: L("Lõi ngoài lỏng", "Liquid outer core"), km: 5150, T: [3800, 5200], P: [136, 329], g: [10.68, 4.4], m: ROCK.liquid, s: 15, c: "#ffb13d", t: L("Biển sắt và niken nóng chảy. Dòng chảy ở đây tạo ra từ trường che chở sự sống.", "A sea of molten iron and nickel. Its currents make the magnetic field that shelters life.") },
      { n: L("Lõi trong rắn", "Solid inner core"), km: 6371, T: [5200, 5400], P: [329, 364], g: [4.4, 0], m: ROCK.solid, s: 13, c: "#fff0c4", t: L("Khối sắt rắn, nóng gần bằng bề mặt Mặt Trời. Áp suất giữ cho nó không chảy.", "A ball of solid iron, about as hot as the Sun's surface. Pressure keeps it from melting.") } ] },
    mars: { name: L("Sao Hỏa", "Mars"), R: 3390, layers: [
      { n: L("Vỏ", "Crust"), km: 50, T: [-60, 500], P: [0, .5], g: [3.72, 3.73], m: ROCK.basalt, s: 10, c: "#a5573a", t: L("Đá bazan phủ bụi oxit sắt. Dày trung bình khoảng 50 km theo máy đo InSight.", "Basalt under iron-oxide dust. About 50 km thick on average, from InSight's seismometer.") },
      { n: L("Lớp phủ", "Mantle"), km: 1565, T: [500, 1700], P: [.5, 17], g: [3.73, 3.0], m: ROCK.upper, s: 16, c: "#a34a1f", t: L("Đá giàu sắt, nguội chậm vì Sao Hỏa không có mảng kiến tạo.", "Iron-rich rock that cools slowly, because Mars has no plate tectonics.") },
      { n: L("Lớp đá nóng chảy", "Molten silicate layer"), km: 1715, T: [1700, 2000], P: [17, 19], g: [3.0, 2.9], m: ROCK.melt, s: 9, c: "#e2701f", t: L("Lớp khoảng 150 km bao quanh lõi, do hai nhóm nghiên cứu đề xuất năm 2023.", "A layer of about 150 km around the core, proposed by two teams in 2023.") },
      { n: L("Lõi lỏng", "Liquid core"), km: 2777, T: [2000, 2200], P: [19, 37], g: [2.9, 1.2], m: ROCK.liquid, s: 14, c: "#ffae42", t: L("Sắt lỏng lẫn lưu huỳnh và nguyên tố nhẹ. Từ trường toàn cầu đã tắt khoảng 4 tỷ năm trước.", "Liquid iron with sulphur and light elements. The global magnetic field died about 4 billion years ago.") },
      { n: L("Lõi trong", "Inner core"), km: 3390, T: [2200, 2250], P: [37, 40], g: [1.2, 0], m: ROCK.solid, s: 12, c: "#ffe3a8", t: L("Một nghiên cứu năm 2025 báo cáo lõi rắn bán kính khoảng 600 km. Kết quả này còn cần kiểm chứng.", "A 2025 study reports a solid core of about 600 km in radius. The result still needs confirming.") } ] },
    europa: { name: L("Europa", "Europa"), R: 1561, ocean: true, floor: 120, layers: [
      { n: L("Vỏ băng", "Ice shell"), km: 25, T: [-160, -4], P: [0, .03], g: [1.31, 1.32], m: ROCK.ice, s: 15, c: "#a9d3e8", t: L("Băng cứng như đá. Độ dày chưa chắc chắn, các ước tính từ vài km tới hơn 30 km.", "Ice as hard as rock. Its thickness is uncertain, with estimates from a few to over 30 km.") },
      { n: L("Đại dương", "Ocean"), km: 118, T: [-4, 0], P: [.03, .15], g: [1.32, 1.4], s: 16, c: "#0f4c75", t: L("Nước mặn, có thể nhiều gấp đôi toàn bộ đại dương Trái Đất. Tối hoàn toàn.", "Salt water, perhaps twice as much as in all of Earth's oceans. Completely dark.") },
      { n: L("Đáy biển", "Sea floor"), km: 120, T: [0, 4], P: [.15, .16], g: [1.4, 1.4], s: 1e9, c: "#5b4636", t: L("Ống khói nhiệt và sinh vật ở đây là GIẢ ĐỊNH. Chưa ai tìm thấy sự sống ngoài Trái Đất.", "The vents and creatures here are HYPOTHETICAL. No life has been found beyond Earth.") } ] },
    enceladus: { name: L("Enceladus", "Enceladus"), R: 252, ocean: true, floor: 62, layers: [
      { n: L("Vỏ băng", "Ice shell"), km: 22, T: [-190, -2], P: [0, .002], g: [.113, .12], m: ROCK.ice, s: 14, c: "#dcecf5", t: L("Ở cực nam, băng mỏng hơn nhiều. Các vết nứt phun hơi nước ra không gian.", "At the south pole the ice is much thinner, and cracks spray water vapour into space.") },
      { n: L("Đại dương", "Ocean"), km: 60.5, T: [-2, 1], P: [.002, .007], g: [.12, .13], s: 14, c: "#13506e", t: L("Tàu Cassini đã bay qua cột phun và đo được muối, chất hữu cơ và khí hydro.", "Cassini flew through the plume and measured salts, organic matter and hydrogen.") },
      { n: L("Đáy biển", "Sea floor"), km: 62, T: [1, 90], P: [.007, .007], g: [.13, .13], s: 1e9, c: "#6b5443", t: L("Hạt silica trong cột phun gợi ý có suối nóng dưới đáy. Sinh vật ở đây là GIẢ ĐỊNH.", "Silica grains in the plume hint at hot springs below. The creatures here are HYPOTHETICAL.") } ] },
  };
  const FRAG = `
  precision highp float; uniform sampler2D uRidge, uCrater; uniform vec2 uRes; uniform float uFov, uU, uEnd, uTime, uTa, uTb, uExit; uniform mat3 uLook;
  uniform vec3 uA[2], uB[2]; uniform vec4 uM[2], uK[2]; out vec4 o;
  // glow of hot matter, dimmed for the eye: dull red, orange, yellow, white
  vec3 bb(float k){ float x = clamp((k - 650.) / 4900., 0., 1.); return vec3(smoothstep(0., .22, x), pow(x, 1.45) * .66, pow(x, 3.) * .42) * (.16 + 1.15 * x); }
  vec3 film(vec3 x){ x = clamp(x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14), 0., 1.); return pow(x, vec3(1. / 2.2)); }
  float hash(vec2 p){ return fract(sin(dot(p, vec2(41.31, 289.17))) * 43758.545); }
  vec3 cells(vec2 p, float wrap){ vec2 i = floor(p), f = fract(p); float a = 9., b = 9.; float id = 0.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), c = i + g; c.x = mod(c.x, wrap); vec2 r = g + vec2(hash(c), hash(c + 7.7)) * .85 + .07 - f; float d = dot(r, r); if (d < a) { b = a; a = d; id = hash(c + 3.1); } else if (d < b) b = d; } return vec3(sqrt(a), sqrt(b) - sqrt(a), id); }
  vec4 rk(vec2 u, float l){ return textureLod(uRidge, u, l); }
  void main(){
    vec2 q = (gl_FragCoord.xy * 2. - uRes) / uRes.y; vec3 d = uLook * normalize(vec3(q * tan(uFov * .5), -1.)); d.z = -d.z;   // +z = down the shaft
    float th = atan(d.y, d.x) / 6.2831853, s = max(length(d.xy), .0035), t = 1. / s, z = 0., disp = 0.; int k = 0; vec4 n1, n2; float lod = 0.;
    vec3 col = vec3(0.); vec3 hot = bb(mix(uTa, uTb, .5) + 273.);
    for (int i = 0; i < 5; i++) { z = uU + d.z * t; lod = clamp(log2(t * 1.1), 0., 7.); n1 = rk(vec2(th * 2., z * .085), lod); n2 = rk(vec2(th * 5. + .31, z * .23), lod); disp = n1.r * .72 + n2.r * .2; t = mix(t, (1. + disp) / s, .75); }
    z = uU + d.z * t; k = z + n1.r * 1.6 > uEnd ? 1 : 0; vec3 A = uA[k], B = uB[k]; vec4 m = uM[k], K = uK[k]; float Tk = (k == 0 ? uTa : uTb) + 273.; vec3 glow = bb(Tk);
    vec4 n3 = rk(vec2(th * 14., z * .62), lod + .5); vec4 c1 = textureLod(uCrater, vec2(th * 3., z * .12), lod);
    vec2 slope = vec2(n1.g * .05 + n2.g * .035 + n3.g * .02, n1.b * .05 + n2.b * .035 + n3.b * .02); vec3 rad = vec3(d.xy / s, 0.), tan_ = vec3(-rad.y, rad.x, 0.);
    vec3 N = normalize(-rad + tan_ * slope.x * .35 + vec3(0., 0., 1.) * slope.y * .35), P = d * t; float ds = length(P), lamp = max(dot(N, -d), 0.) * 5.5 / (1. + ds * ds * .16), spec = pow(max(dot(reflect(d, N), -d), 0.), 26.);
    float strata = rk(vec2(.17, z * .05), 0.).r + .5 * rk(vec2(.63, z * .21 + n1.r * .1), 0.).r; vec3 base = mix(B, A, clamp(.5 + strata * 1.5 + n3.r * .7, 0., 1.));
    vec3 wall = base * (lamp * .62 + .015) * clamp(1. - n2.a * 4. - n1.a * 3., .25, 1.5) + spec * lamp * .10 * (1. + K.y * 3.);
    float seam = smoothstep(.015, .11, n2.a) * .7 + smoothstep(.02, .13, n1.a); seam += pow(smoothstep(.12, .0, abs(n1.r + .03 * sin(z + uTime * .3))), 5.) * .5;
    wall += glow * (seam * m.x * (1.05 + .25 * sin(uTime * .8 + z * .7 + th * 25.)) + m.y * max(0., .5 + 1.4 * c1.r + 1.2 * n1.r));
    if (K.x > .5) { vec3 c = cells(vec2(fract(th) * 14., z * .55), 14.); vec3 F = normalize(-rad + tan_ * (c.z - .5) * 1.5 + vec3(0., 0., fract(c.z * 7.3) - .5) * 1.5); float gl = pow(max(dot(reflect(d, F), -d), 0.), 14.);
      wall = mix(B, A, c.z) * (.10 + max(dot(F, -d), 0.) * lamp * .9) + gl * lamp * .9 * vec3(1., .95, .85) + glow * (m.y * (.35 + .5 * c.z) + smoothstep(.07, .0, c.y) * .62); }
    if (K.y > .5) { vec3 c = cells(vec2(fract(th) * 9., z * .2 + n1.r * 2.), 9.); float crackle = smoothstep(.05, .0, c.y); wall = mix(B, A, clamp(.42 + n1.r * 1.3 + n3.r * .6, 0., 1.)) * (lamp * .5 + .05) + vec3(.55, .85, 1.) * (crackle * .32 * lamp + spec * lamp * .3) + vec3(.02, .10, .17) * (1. + 1.4 * c1.r) * (1.4 - uExit); }
    vec3 far = bb((d.z > 0. ? uTb : uTa) + 273.) * max(uM[0].y, uM[0].x * .22) * 1.5 + (uK[0].y > .5 ? vec3(.01, .05, .09) * (1. - uExit) : vec3(0.));
    col = mix(far, wall, exp(-ds * (uM[k].y > .3 ? .085 : .06)));
    // liquid iron: bright currents inside a dense glowing fluid
    float liq = uM[0].z; float seen = uM[0].z > .5 ? min(ds + 60., 60.) : ds; if (uM[0].z > .5 || uM[1].z > .5) { vec3 acc = vec3(0.); float tr = 1., st = .55;
      for (int i = 0; i < 20; i++) { float w = .5 + (float(i) + fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))) * st; vec3 p = d * w; float Z = p.z + uU; if (uM[0].z > .5 ? Z > uEnd : Z < uEnd) { if (uM[0].z > .5) break; else continue; } if (uM[0].z < .5 && w > 14.) break;
        vec2 wv = textureLod(uCrater, vec2(p.x * .035 + uTime * .006, Z * .028), 4.).rg * vec2(.5, .02); float a = textureLod(uRidge, p.xy * .055 + wv + vec2(Z * .013, -uTime * .008), 3.4).r, b = textureLod(uRidge, vec2(p.y * .05 - wv.y, Z * .042 + uTime * .012) + a * .10, 3.).r;
        float f = smoothstep(-.06, .30, a + b), hotf = smoothstep(.13, .36, a + b); float dn = (.05 + f * .26) * st; acc += tr * dn * (glow * 0. + vec3(.95, .27, .035) * (.03 + .34 * f * f) + vec3(1., .56, .16) * hotf * 1.05); tr *= exp(-dn * 1.15); }
      if (uM[0].z > .5) { float zEnd = (uEnd - uU) / max(d.z, .001); vec3 back = d.z > 0. && zEnd < 40. ? vec3(1., .55, .18) * .45 : vec3(.34, .06, .006) * .4; col = acc + tr * back; } else col = mix(col, acc + col * tr, 1.); }
    col *= 1. - .25 * dot(q, q) * .3; o = vec4(film(col * 1.08), 1.);
  }`;

  class Dive {
    constructor(tiles) {
      this.scene = new T.Scene(); this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); const V = (n) => Array.from({ length: 2 }, () => new n());
      this.u = { uRidge: { value: tiles[0].tex }, uCrater: { value: tiles[1].tex }, uRes: { value: new T.Vector2() }, uFov: { value: 1 }, uU: { value: 0 }, uEnd: { value: 9 }, uTime: { value: 0 }, uTa: { value: 0 }, uTb: { value: 0 }, uExit: { value: 0 }, uLook: { value: new T.Matrix3() }, uA: { value: V(T.Vector3) }, uB: { value: V(T.Vector3) }, uM: { value: V(T.Vector4) }, uK: { value: V(T.Vector4) } };
      const q = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ glslVersion: T.GLSL3, depthTest: false, depthWrite: false, uniforms: this.u, vertexShader: "void main(){ gl_Position = vec4(position.xy, 0., 1.); }", fragmentShader: FRAG })); q.frustumCulled = false; this.scene.add(q);
      this.pace = 1; this.tiles = tiles;
    }
    start(id) { this.body = BODIES[id]; this.id = id; this.i = 0; this.f = 0; this.time = 0; this.pushMat(); }
    jump(i) { this.i = i; this.f = 0; this.pushMat(); }
    layer() { return this.body.layers[this.i]; }
    pushMat() { const l = this.body.layers; [l[this.i], l[Math.min(this.i + 1, l.length - 1)]].forEach((x, k) => { const m = x.m || ROCK.ice; this.u.uA.value[k].set(...m.a); this.u.uB.value[k].set(...m.b); this.u.uM.value[k].set(m.crack, m.heat, m.liquid || 0, 0); this.u.uK.value[k].set(m.crystal || 0, m.ice || 0, 0, 0); }); }
    ocean() { return !!this.body.ocean && this.i > 0; }
    step(dt) {
      this.time += dt; const ls = this.body.layers, l = ls[this.i]; if (l.s > 1e6) { this.f = Math.min(1, this.f + dt * this.pace / 60); return; } this.f += dt * this.pace / l.s;
      if (this.f >= 1) { if (this.i < ls.length - 1) { this.i++; this.f = 0; this.pushMat(); } else this.f = 1; } else if (this.f < 0) { if (this.i > 0) { this.i--; this.f = 0.999; this.pushMat(); } else this.f = 0; }
    }
    read() { const l = this.layer(), top = this.i ? this.body.layers[this.i - 1].km : 0, m = (a) => a[0] + (a[1] - a[0]) * this.f; return { km: top + (l.km - top) * this.f, T: m(l.T), P: m(l.P), g: m(l.g), layer: l }; }
    pose(w, h, fov, yaw, pitch) {
      const ls = this.body.layers, l = ls[this.i], nx = ls[Math.min(this.i + 1, ls.length - 1)], SP = 3.2, len = Math.min(l.s, 20) * SP; let u0 = 0; for (let k = 0; k < this.i; k++) u0 += Math.min(ls[k].s, 20) * SP;
      const U = this.u; U.uRes.value.set(w, h); U.uFov.value = fov; U.uU.value = u0 + this.f * len; U.uEnd.value = this.i === ls.length - 1 ? 1e6 : u0 + len; U.uTime.value = this.time; const r = this.read(); U.uTa.value = r.T; U.uTb.value = nx.T[0]; U.uExit.value = this.body.ocean ? Math.max(0, this.f * 1.4 - 0.4) : 0;
      const e = new T.Matrix4().makeRotationFromEuler(new T.Euler(0.34 + pitch + Math.sin(this.time * 0.4) * 0.02, yaw + Math.sin(this.time * 0.31) * 0.03, Math.sin(this.time * 0.13) * 0.12, "YXZ")); U.uLook.value.setFromMatrix4(e);
    }
    /* colour of the light that falls into the cabin */
    glow() { const r = this.read(), k = r.T + 273, x = Math.min(1, Math.max(0, (k - 650) / 4900)), m = r.layer.m || ROCK.ice; return { c: [Math.min(1, x * 5), 0.25 + 0.6 * x, 0.1 + 0.5 * x], p: m.ice ? 0 : (m.heat * 1.6 + m.crack * 0.35) * (x > 0 ? 1 : 0) }; }
  }

  /* ---------------- the dark ocean and its floor ---------------- */
  const rng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const WATER = `vec3 water(vec3 c, float d){ return mix(vec3(.0025, .012, .022), c * exp(-d * vec3(.036, .013, .010)), exp(-d * .017)); }
  vec3 film(vec3 x){ x = clamp(x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14), 0., 1.); return pow(x, vec3(1. / 2.2)); }`;
  class Ocean {
    constructor(tiles, lowEnd) {
      const s = this.scene = new T.Scene(), R = rng(7), H = tiles[0].h, C = tiles[1].h, N = 1024, S = 260; s.background = new T.Color().setRGB(.0285, .0745, .1085, T.LinearSRGBColorSpace); this.time = 0;
      const at = (h, u, v) => { u = ((u % 1) + 1) % 1 * N; v = ((v % 1) + 1) % 1 * N; const i = u | 0, j = v | 0, a = u - i, b = v - j, g = (x, y) => h[(y & 1023) * N + (x & 1023)]; return (g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b; };
      const vents = this.vents = []; for (let i = 0; i < 17; i++) { const a = i / 17 * 6.283 * 2 + R() * 0.7, r = 8 + 30 * Math.sqrt(R()); vents.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, h: 3.5 + R() * 9, r: 0.55 + R() * 0.8 }); }
      const floor = this.floor = (x, z) => { let y = at(H, x / 170 + 0.2, z / 170) * 17 + at(H, x / 38, z / 38 + 0.4) * 3.2 + at(C, x / 21, z / 21) * 1.2; for (const v of vents) y += 2.6 * Math.exp(-((x - v.x) ** 2 + (z - v.z) ** 2) / (v.r * v.r * 9)); return y; };
      const U = this.u = { uTime: { value: 0 }, uLamp: { value: 1 }, uDir: { value: new T.Vector3(0, 0, -1) }, uRidge: { value: tiles[0].tex } };
      const lit = (vary) => ({ uniforms: U, vertexShader: `varying vec3 p, n; varying vec3 lp; void main(){ vec4 w = modelMatrix * vec4(position, 1.); p = w.xyz; lp = position; n = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: `varying vec3 p, n, lp; uniform vec3 uDir; uniform float uLamp, uTime; uniform sampler2D uRidge; ${WATER} void main(){ vec3 e = cameraPosition - p; float d = length(e); e /= d; ${vary}
          float cone = smoothstep(.72, .93, dot(-e, uDir)); float l = max(dot(N, e), 0.) * (.25 + cone * 1.6) * uLamp * 78. / (9. + d * d * .028); vec3 c = alb * (l + vec3(.006, .014, .02)) + em; gl_FragColor = vec4(film(water(c, d)), 1.); }` });
      const g = new T.PlaneGeometry(S, S, lowEnd ? 200 : 340, lowEnd ? 200 : 340); g.rotateX(-Math.PI / 2); const pa = g.attributes.position; for (let i = 0; i < pa.count; i++) pa.setY(i, floor(pa.getX(i), pa.getZ(i))); g.computeVertexNormals();
      const vg = `float hv = 0.; ${vents.map((v) => `hv += exp(-dot(p.xz - vec2(${v.x.toFixed(2)}, ${v.z.toFixed(2)}), p.xz - vec2(${v.x.toFixed(2)}, ${v.z.toFixed(2)})) * ${(1 / (v.r * v.r * 11)).toFixed(4)});`).join("")}`;
      s.add(new T.Mesh(g, new T.ShaderMaterial(lit(`${vg} vec4 a = texture2D(uRidge, p.xz / 7.), b = texture2D(uRidge, p.xz / 1.9 + .3); vec3 N = normalize(n - vec3(a.g, 0., a.b) * .045 - vec3(b.g, 0., b.b) * .02); vec3 alb = mix(vec3(.19, .165, .14), vec3(.36, .33, .28), clamp(.5 + a.r + b.r * .6, 0., 1.)); alb = mix(alb, vec3(.52, .40, .20), clamp(hv, 0., 1.) * .5 * (.6 + a.r * 2.)); vec3 em = vec3(.05, .55, .42) * pow(clamp(hv, 0., 1.), 1.6) * smoothstep(.05, .28, b.r + a.r * .5) * .16;`))));
      /* chimneys: lumpy tubes of mineral, several per vent */
      const cm = new T.ShaderMaterial(lit(`vec4 a = texture2D(uRidge, vec2(atan(lp.x, lp.z) * .32, lp.y * .16)); vec3 N = normalize(n + vec3(a.g, a.b, -a.g) * .05); vec3 alb = mix(vec3(.10, .085, .075), vec3(.50, .42, .32), clamp(.45 + a.r * 1.6, 0., 1.)); vec3 em = vec3(1., .34, .08) * smoothstep(.10, .22, a.a + .05) * .10;`)); cm.side = T.DoubleSide;
      const mouths = []; for (const v of vents) for (let k = 0; k < 3 + (R() * 3 | 0); k++) {
        const x = v.x + (R() - 0.5) * v.r * 3, z = v.z + (R() - 0.5) * v.r * 3, h = v.h * (k ? 0.25 + R() * 0.6 : 1), r = v.r * (k ? 0.4 + R() * 0.3 : 0.8), y0 = floor(x, z) - 0.8, pts = [], sd = R() * 9; for (let i = 0; i <= 26; i++) { const f = i / 26; pts.push(new T.Vector2(r * (1.25 - 0.85 * Math.pow(f, 0.6)) * (1 + 0.20 * Math.sin(f * 21 + sd) + 0.12 * Math.sin(f * 47 + sd * 2)), f * h)); }
        const lg = new T.LatheGeometry(pts, 18), q = lg.attributes.position, bx = (R() - 0.5) * 0.22, bz = (R() - 0.5) * 0.22; for (let i = 0; i < q.count; i++) { const X = q.getX(i), Y = q.getY(i), Z = q.getZ(i), a = Math.atan2(Z, X), b = 1 + 0.17 * Math.sin(a * 3 + Y * 1.3 + sd) + 0.09 * Math.sin(a * 7 - Y * 2.7); q.setXYZ(i, X * b + bx * Y * Y / h * 1.6, Y, Z * b + bz * Y * Y / h * 1.6); } lg.computeVertexNormals();
        const m = new T.Mesh(lg, cm); m.position.set(x, y0, z); s.add(m); mouths.push([x + bx * h * 1.6, y0 + h, z + bz * h * 1.6, r]); }
      /* points: smoke from the mouths, drifting snow, glowing plankton */
      const pts = (n, fill, size, frag, blend) => { const g = new T.BufferGeometry(), a = new Float32Array(n * 3), b = new Float32Array(n * 4); for (let i = 0; i < n; i++) fill(i, a, b); g.setAttribute("position", new T.BufferAttribute(a, 3)); g.setAttribute("q", new T.BufferAttribute(b, 4));
        const m = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: blend, uniforms: U, vertexShader: size, fragmentShader: frag })); m.frustumCulled = false; s.add(m); return m; };
      pts(lowEnd ? 1500 : 3200, (i, a, b) => { const m = mouths[R() * mouths.length | 0]; a.set(m.slice(0, 3), i * 3); b.set([R(), R() * 6.28, m[3], R()], i * 4); },
        "attribute vec4 q; uniform float uTime; varying float f, d, s; void main(){ f = fract(q.x + uTime * (.045 + q.w * .02)); vec3 p = position; float w = .12 * q.z + f * 2.4; p.y += f * 13.; p.x += sin(q.y + f * 7. + uTime * .2) * w * .55 + f * f * 4.; p.z += cos(q.y * 1.7 + f * 6.) * w * .55; vec4 v = modelViewMatrix * vec4(p, 1.); d = length(v.xyz); s = q.w; gl_PointSize = min((.35 + f * 3.4) * 620. / max(-v.z, .5), 420.); gl_Position = projectionMatrix * v; }",
        `varying float f, d, s; ${WATER} void main(){ vec2 c = gl_PointCoord - .5; float r = dot(c, c) * 4.; if (r > 1.) discard; float a = pow(1. - r, 2.) * smoothstep(0., .04, f) * (1. - f) * .16; vec3 k = mix(vec3(.09, .08, .075), vec3(.26, .24, .22), s) * (22. / (9. + d * d * .05)); gl_FragColor = vec4(film(water(k, d)), a * exp(-d * .012)); }`, T.NormalBlending);
      this.snow = pts(lowEnd ? 1400 : 3000, (i, a, b) => { a.set([R() * 60, R() * 40, R() * 60], i * 3); b.set([R(), R(), R(), R()], i * 4); },
        "attribute vec4 q; uniform float uTime; varying float d, g; void main(){ vec3 b = vec3(60., 40., 60.), p = position; p.y -= uTime * (.10 + q.x * .12); p.x += sin(uTime * .2 + q.y * 6.) * .5; p = mod(p - cameraPosition, b) - b * .5; vec4 v = viewMatrix * vec4(p + cameraPosition, 1.); d = length(v.xyz); g = step(.93, q.w); gl_PointSize = clamp((.028 + q.z * .035 + g * .05) * 620. / max(-v.z, .5), 1., 16.); gl_Position = projectionMatrix * v; }",
        `varying float d, g; ${WATER} void main(){ vec2 c = gl_PointCoord - .5; float r = dot(c, c) * 4.; if (r > 1.) discard; vec3 k = mix(vec3(.75, .85, .9) * (6. / (4. + d * d * .16)), vec3(.15, 1., .8) * 1.1, g); gl_FragColor = vec4(k * (1. - r) * exp(-d * .05), 1.); }`, T.AdditiveBlending);
      /* imagined drifters: bells of clear jelly with lines of light, and thin trailing arms */
      const bell = new T.SphereGeometry(1, 36, 22, 0, 6.2832, 0, 1.75), arms = []; const jm = (tent) => new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: U,
        vertexShader: `attribute vec4 seed; varying vec3 n, p, l; varying vec2 t; varying float s; uniform float uTime; void main(){ s = seed.x; t = uv; vec3 a = position; float b = sin(uTime * (1.1 + s * .5) + s * 40.); l = a; ${tent ? "float f = -a.y; a.x += sin(uTime * .9 + f * 1.8 + s * 30. + uv.x * 9.) * .12 * f; a.z += cos(uTime * .7 + f * 1.5 + s * 11. + uv.x * 5.) * .12 * f; a.xz *= 1. - .09 * b;" : "a.xz *= 1. + .11 * b * smoothstep(.9, -.2, a.y); a.y *= 1. - .10 * b;"} vec4 w = instanceMatrix * vec4(a, 1.); w.y += sin(uTime * .25 + s * 60.) * 1.4 + b * .1; w.x += sin(uTime * .11 + s * 20.) * 2.; p = w.xyz; n = normalize(mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: `varying vec3 n, p, l; varying vec2 t; varying float s; uniform float uTime; void main(){ vec3 e = cameraPosition - p; float d = length(e), f = pow(1. - abs(dot(normalize(n), e / d)), 2.2); vec3 h = mix(vec3(.10, .75, 1.), vec3(.95, .35, .75), smoothstep(.55, .9, s)); ${tent ? "float k = .20 * (1. - t.y) * (.6 + .8 * smoothstep(.75, 1., sin(t.y * 26. - uTime * 2.6 + s * 9.)));" : "float rib = smoothstep(.86, 1., cos(t.x * 6.2832 * 12.)); float run = smoothstep(.55, 1., sin(l.y * 5. + uTime * 2.2 + s * 9.)); float k = f * .85 + .05 + rib * (.10 + .55 * run) + smoothstep(.55, .1, length(l - vec3(0., .35, 0.))) * .22;"} gl_FragColor = vec4(pow(h * k * exp(-d * .022), vec3(1. / 1.9)), 1.); }` });
      const A = 14, seg = 22; { const v = [], uv = [], ix = []; for (let a = 0; a < A; a++) { const q = a / A * 6.2832, r = a % 2 ? 0.93 : 0.35, w = a % 2 ? 0.012 : 0.05, len = a % 2 ? 4.2 : 2.6; for (let i = 0; i <= seg; i++) { const f = i / seg; for (const k of [-1, 1]) { v.push(Math.cos(q) * r - Math.sin(q) * k * w * (1 - f * 0.7), -0.15 - f * len, Math.sin(q) * r + Math.cos(q) * k * w * (1 - f * 0.7)); uv.push(a / A, f); } if (i < seg) { const b = (a * (seg + 1) + i) * 2; ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } } } const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(v, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); arms.push(g); }
      const n = 62, seed = new Float32Array(n * 4), M = new T.Matrix4(), Q = new T.Quaternion(); const J = [[bell, false], [arms[0], true]].map(([g, t]) => { const m = new T.InstancedMesh(g, jm(t), n); m.frustumCulled = false; s.add(m); return m; });
      for (let i = 0; i < n; i++) { const a = R() * 6.28, r = 14 + R() * 42, x = Math.cos(a) * r, z = Math.sin(a) * r, k = 0.35 + R() * R() * 1.7; seed.set([R(), R(), R(), R()], i * 4); Q.setFromEuler(new T.Euler((R() - 0.5) * 0.7, R() * 6, (R() - 0.5) * 0.7)); M.compose(new T.Vector3(x, floor(x, z) + (i < 36 ? 4 + R() * 15 : 30 + R() * 400), z), Q, new T.Vector3(k, k, k)); J.forEach((m) => m.setMatrixAt(i, M)); } J.forEach((m) => m.geometry.setAttribute("seed", new T.InstancedBufferAttribute(seed, 4)));
      /* tube worms around the vents */
      const wg = new T.CylinderGeometry(0.035, 0.05, 1, 7, 6); wg.translate(0, 0.5, 0); const nw = lowEnd ? 700 : 1500, wm = new T.InstancedMesh(wg, new T.ShaderMaterial({ uniforms: U, vertexShader: "varying vec3 p, n; varying float y; uniform float uTime; void main(){ y = position.y; vec4 w = instanceMatrix * vec4(position, 1.); w.x += sin(uTime * .8 + w.x * 1.7 + w.z) * .10 * y * y; w.z += cos(uTime * .6 + w.z * 1.3) * .08 * y * y; p = w.xyz; n = normalize(mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }",
        fragmentShader: `varying vec3 p, n; varying float y; uniform vec3 uDir; uniform float uLamp; ${WATER} void main(){ vec3 e = cameraPosition - p; float d = length(e); e /= d; vec3 a = mix(vec3(.62, .58, .50), vec3(.75, .06, .04), smoothstep(.80, .86, y)); float l = (max(dot(n, e), 0.) * .8 + .2) * (.25 + smoothstep(.72, .93, dot(-e, uDir)) * 1.6) * uLamp * 30. / (9. + d * d * .05); gl_FragColor = vec4(film(water(a * l + vec3(.3, .02, .04) * smoothstep(.8, .9, y) * .12, d)), 1.); }` }), nw);
      for (let i = 0; i < nw; i++) { const v = vents[(i / nw * vents.length) | 0], c = Math.floor(R() * 4), ca = c * 1.7 + v.x, a = R() * 6.28, r = R() * 0.7, x = v.x + Math.cos(ca) * v.r * 2.3 + Math.cos(a) * r, z = v.z + Math.sin(ca) * v.r * 2.3 + Math.sin(a) * r, k = 0.6 + R() * 1.1; Q.setFromEuler(new T.Euler((R() - 0.5) * 0.7, 0, (R() - 0.5) * 0.7)); M.compose(new T.Vector3(x, floor(x, z) - 0.05, z), Q, new T.Vector3(1, k, 1)); wm.setMatrixAt(i, M); } wm.frustumCulled = false; s.add(wm);
      this.ang = 0.6; this.y = 60;
    }
    step(dt, dive) { this.time += dt; this.u.uTime.value = this.time; this.ang += dt * 0.032 * Math.max(0.3, Math.min(2, Math.abs(dive.pace))); this.high = dive.i === 1 ? (1 - Math.pow(dive.f, 0.7)) * 420 + 34 : 34 * Math.exp(-dive.f * 60 / 5.5); }
    pose(cam, yaw, pitch) {
      const r = 41 + 7 * Math.sin(this.ang * 1.7), x = Math.cos(this.ang) * r, z = Math.sin(this.ang) * r; let f = -99; for (let k = -2; k <= 6; k++) { const a = this.ang + k * 0.05; f = Math.max(f, this.floor(Math.cos(a) * r, Math.sin(a) * r)); }
      const ty = f + 4.4 + this.high; this.y = this.high > 30 ? ty : this.y + (ty - this.y) * 0.05; const low = Math.min(1, this.high / 30), k = this.ang + 0.5; cam.position.set(x, this.y, z);
      const tx = Math.cos(k) * r * 0.48 - x, tz = Math.sin(k) * r * 0.48 - z; cam.rotation.set(-0.19 - low * 0.55 + pitch + Math.sin(this.time * 0.35) * 0.015, Math.atan2(-tx, -tz) + yaw, Math.sin(this.time * 0.27) * 0.025, "YXZ"); cam.getWorldDirection(this.u.uDir.value);
    }
  }
  window.ExploreDive = { BODIES, Dive, Ocean };
})();
