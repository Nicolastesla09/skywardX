/* SkyStarLifeView (SKY-226): the picture of "the life of one star", drawn live by one fragment shader.
   params() is pure: the slider's state (stage, k, R, T, fate, end amount) gives every picture value, so dragging morphs
   and the same position always looks the same; only the boiling, turning and flowing follow the real-time clock.
   mount(canvas) puts a WebGL canvas behind the given 2D canvas (which keeps the "Sun today" comparison and the lock
   veil); it returns null without WebGL and the page keeps its 2D drawing. destroy() releases the context.
   The picture is an illustration: sizes are compressed, only the Sun beside the star is to the true ratio of radii. */
(function (global) {
  "use strict";

  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;
  function ramp(stops, x) {
    if (x <= stops[0][0]) return stops[0][1];
    for (let i = 1; i < stops.length; i++) if (x <= stops[i][0]) {
      const [x0, v0] = stops[i - 1], [x1, v1] = stops[i], t = (x - x0) / (x1 - x0);
      return Array.isArray(v0) ? v0.map((v, j) => mix(v, v1[j], t)) : mix(v0, v1, t);
    }
    return stops[stops.length - 1][1];
  }
  /* what the eye would call the colour of a star of this temperature, a little saturated (sRGB 0..1) */
  const TEMP = [[2600, [1, .30, .07]], [3200, [1, .40, .12]], [3800, [1, .53, .21]], [4800, [1, .70, .36]], [5772, [1, .85, .55]],
    [6800, [1, .95, .83]], [8000, [.80, .87, 1]], [10500, [.55, .70, 1]], [20000, [.47, .63, 1]], [40000, [.38, .52, 1]]];
  const tempColor = (T) => ramp(TEMP, T);
  /* radius on screen (share of 0.46 of the height), compressed: log10 R/Rsun -> share */
  const screenR = (R) => ramp([[-1, .34], [0, .43], [1, .56], [2, .68], [3, .77]], Math.log10(Math.max(R, 1e-3)));

  /* m = { stage, k, R, T, prev?: {R, T}, fate, mass, e } ; for stage "end", R and T are the last state of the star
     and e (0..1) is how far the ending has run */
  function params(m) {
    let R = m.R, T = m.T;
    if (m.prev && m.prev.R > 0 && m.k < 0.06) {   // a jump in the model (helium flash) is crossed smoothly
      const w = smooth(0, 0.06, m.k); R = Math.exp(mix(Math.log(m.prev.R), Math.log(R), w)); T = mix(m.prev.T, T, w);
    }
    const lr = Math.log10(Math.max(R, 1e-3));
    const giant = smooth(.45, 1.6, lr) * (1 - smooth(5500, 10000, T)), hot = smooth(6300, 13000, T), cool = smooth(5200, 3500, T);   // only cool envelopes boil in large cells
    const P = {
      stage: m.stage, mode: m.stage === "pms" ? "cloud" : m.stage === "end" ? "end" : "star",
      R, T, color: tempColor(T), rs: screenR(R), giant, hot,
      cell: mix(mix(mix(11, 7, cool), 15, hot), 1.7, giant), contrast: mix(mix(.27, .07, hot), .42, giant),
      limb: mix(mix(.62, .42, hot), .8, giant), spot: (1 - giant) * smooth(6600, 3600, T), flare: (1 - giant) * smooth(4300, 3300, T),
      fuzz: .085 * giant * giant, corona: mix(mix(.65, 1.15, hot), .35, giant), shell: smooth(1.5, 2.6, lr),
      /* so that the cool giants differ: sup, the enormous ones with a few vast cells; calm, the helium-burning ones */
      sup: smooth(2.25, 2.85, lr) * giant, calm: m.stage === "heb" ? giant * smooth(0, .1, m.k) * (1 - smooth(.9, 1, m.k)) * (1 - smooth(2.25, 2.85, lr)) : 0,
      cloud: 0, disk: 0, jet: 0, starA: 1, neb: 0, nebR: 0, sn: 0, snR: 0, flash: 0, rem: 0, remA: 0, sunA: 1,
    };
    if (m.stage === "pms") {
      P.cloud = Math.pow(1 - m.k, .7); P.disk = 1 - smooth(.6, 1, m.k); P.jet = smooth(0, .08, m.k) * (1 - smooth(.6, .92, m.k));
      P.shell = 0; P.rs *= mix(.4, 1, smooth(.35, 1.05, m.k)); P.fuzz = .05 * (1 - m.k); P.giant = 0; P.cell = mix(3, P.cell, m.k); P.contrast = mix(.4, P.contrast, m.k); P.corona = mix(.35, P.corona, m.k);
    }
    if (m.stage !== "end") return P;
    const e = clamp(m.e || 0, 0, 1), fate = m.fate;
    P.sunA = 1 - smooth(0, .08, e);
    if (fate === "brown_dwarf") { P.color = [.55, .2, .14]; P.corona = .15; P.rs = .3; P.spot = .3; P.flare = 0; return P; }
    if (fate === "co_wd") {
      const off = smooth(0, .3, e);
      P.starA = 1 - smooth(.06, .3, e); P.rs *= 1 - .65 * off; P.fuzz += .2 * off; P.shell *= 1 - off;
      P.nebR = mix(P.rs / (1 - .65 * off), .92, Math.pow(smooth(0, .65, e), .7) * .9) + .12 * smooth(.65, 1, e);
      P.neb = smooth(.02, .22, e) * (1 - .5 * smooth(.65, 1, e)); P.rem = 1; P.remA = smooth(.12, .34, e);
    } else if (fate === "he_wd") {
      const t = smooth(0, .8, e);
      P.rs = mix(P.rs, .05, t); P.color = tempColor(mix(T, 16000, t)); P.spot *= 1 - t; P.flare *= 1 - t; P.contrast *= 1 - t; P.corona *= 1 - .6 * t;
      P.starA = 1 - smooth(.6, .85, e); P.rem = 1; P.remA = smooth(.55, .85, e);
    } else {
      const c = smooth(0, .12, e);
      P.rs *= 1 - .45 * c; P.color = P.color.map((v) => mix(v, 1, c * .7)); P.starA = 1 - smooth(.11, .17, e); P.shell *= 1 - c;
      P.flash = Math.exp(-Math.pow((e - .15) / .065, 2)) * smooth(0, .09, e);
      P.sn = smooth(.12, .2, e) * (1 - .4 * smooth(.7, 1, e)); P.snR = .12 + .84 * Math.pow(clamp((e - .12) / .88, 0, 1), .55);
      P.rem = fate === "bh" ? 3 : 2; P.remA = smooth(.22, .45, e);
    }
    return P;
  }

  /* where the star and the Sun beside it go, in CSS px; the Sun's radius is star radius / R (true ratio) */
  function layout(W, H, P) {
    const unit = H * .46, r = P.rs * unit, sunR = r / Math.max(P.R, 1e-3);
    const big = P.mode === "end" ? 0 : smooth(3, 14, sunR);
    const cx = W / 2 - big * Math.min(W * .14, sunR + 10), cy = H / 2;
    const dot = sunR < 2.6;
    const sun = dot ? { x: Math.min(W - 16, cx + r * .9 + 24), y: Math.min(H - 30, cy + r * .66 + 6), r: 1.8, dot }
      : { x: cx + r + 16 + r * .12 + sunR, y: cy + Math.min(r * .35, H * .12), r: sunR, dot };
    return { cx, cy, unit, r, sunR, sun };
  }

  const VS = "attribute vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }";
  const FS = `
precision highp float;
uniform sampler2D tN, tC;
uniform vec2 uC; uniform float uU, uT;
uniform vec3 uCol;
uniform float uR, uCell, uCon, uLimb, uSpot, uFlare, uFuzz, uCor, uHot, uGiant, uShell, uCloud, uDisk, uJet, uStarA,
uNeb, uNebR, uSn, uSnR, uFlash, uRem, uRemA, uMap, uSup, uCalm;
uniform sampler2D tG;
float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); vec2 uv = i.xy + vec2(37.,17.)*i.z + f.xy;
vec2 rg = texture2D(tN, (uv+.5)/256.).yx; return mix(rg.x, rg.y, f.z); }
float fbm(vec3 p){ return .5*n3(p) + .25*n3(p*2.03) + .125*n3(p*4.01) + .0625*n3(p*8.05); }
float ridge(vec3 p){ float a = 1.-abs(2.*n3(p)-1.), b = 1.-abs(2.*n3(p*2.1)-1.), c = 1.-abs(2.*n3(p*4.3)-1.); return a*a*.55 + b*b*.3 + c*c*.15; }
vec3 cells(vec3 n, float f){ vec3 w = n*n; w *= w; w /= (w.x+w.y+w.z); float s = f/16.;
return texture2D(tC, n.yz*s).rgb*w.x + texture2D(tC, n.zx*s+.37).rgb*w.y + texture2D(tC, n.xy*s+.71).rgb*w.z; }
/* a star-in-a-box convection run on a map of the globe: three moments of it in the three channels */
float gmap(vec3 q){ vec2 uv = vec2(atan(q.x, q.z)/6.2831853+.5, .5-asin(clamp(q.y,-1.,1.))/3.14159265); vec3 s = texture2D(tG, uv).rgb;
vec3 k = .5+.5*cos(6.2831853*(uT/48.+vec3(0.,.3333,.6667))); k *= k; return dot(s, k)/(k.x+k.y+k.z); }
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
vec3 space(vec2 p){
vec3 c = vec3(.006,.008,.018);
vec2 g = p*17.; vec2 i = floor(g); vec4 h = texture2D(tN, (i+.5)/256.);
float h2 = texture2D(tN, (i.yx+91.5)/256.).r;
if (h.r > .9) { vec2 q = fract(g) - .5 - (vec2(h.g, h2)-.5)*.6; c += vec3(.75,.82,1.)*exp(-dot(q,q)*150.)*(h.r-.9)*7.*(.8+.2*sin(uT*1.3+h2*30.)); }
return c;
}
/* the face of the star: n = point on the unit sphere */
vec3 surface(vec3 n, float mu){
vec3 q = n; q.yz = rot(.38)*q.yz; q.xz = rot(uT*mix(.035,.012,uGiant))*q.xz;
float sp = mix(.20, .05, uGiant);
vec3 w = vec3(n3(q*2.3+uT*sp), n3(q*2.3+7.-uT*sp), n3(q*2.3+13.+uT*sp*.7)) - .5;
float v = 0., hi = 0.;
if (uGiant < .99) { /* granulation: two sizes of cells, over a mottled network */
vec3 a = cells(normalize(q + w*.07), uCell);
vec3 b = cells(normalize(q - w*.11), uCell*2.9);
float m = fbm(q*4.5 + w + uT*.03) - .47;
float g1 = smoothstep(0., .8, a.g)*.55 + (.65-a.r)*.55 - .45 + (a.b-.5)*.45, g2 = smoothstep(0., .85, b.g)*.6 + (.6-b.r)*.4 - .45;
v = (g1*.65 + g2*.55)*(1.-uHot*.8) + m*1.5 + (fbm(q*3.4 + w*2.4 + uT*.09) - .47)*uHot*5.; hi = smoothstep(.55, .85, fbm(q*7. - uT*.06 + w*2.));
v = v*(1.-uGiant)*(1.-uGiant);
}
if (uGiant > .01) { /* a few very large convection cells, soft, lopsided */
vec3 qq = q + w*.55;
float a = fbm(qq*1.45 + uT*.028), b = fbm(qq*3.4 - uT*.05 + 3.), c = n3(q*11. + w*3. + uT*.12);
float g = (a - .47)*3.0 + (b - .47)*1.15 + (c - .5)*.25;
if (uMap > .5) { /* red giants: many cells; the enormous ones: a few, vast and lopsided */
float m1 = gmap(normalize(q + w*.10)), m2 = gmap(normalize(q.zxy*vec3(1.,-1.,1.) + w*.08));
float m = mix((m1 + m2 - 1.04)*.95 + (n3(q*3.1 + w) - .5)*.55, (m1 - .52)*1.35 + (n3(q*2.2 - w) - .5)*.3, uSup);
g = m + (b - .47)*.7 + (c - .5)*.18;
}
if (uCalm > .001) { /* helium burners have settled: smaller, quieter cells */
vec3 h = cells(normalize(q + w*.09), 5.2); g = mix(g, (h.g - .38)*.9 + (b - .47)*1.2, uCalm*.8);
}
v += g*(.25 + .75*uGiant)*smoothstep(0., .35, uGiant); hi = mix(hi, smoothstep(.2, .75, g), uGiant);
}
float blue = smoothstep(.72, .98, uCol.b);
vec3 col = uCol;
vec3 dim = uCol*mix(vec3(.82,.66,.55), vec3(.55,.34,.30), uGiant); dim = mix(dim, uCol*vec3(.60,.76,.98), max(uHot, blue));
col = mix(dim, col, clamp(.72 + v*uCon*2.4, 0., 1.));
col *= 1. + v*uCon*.75;
col += vec3(.20,.22,.20)*uHot*mu*mu*mu + uCol*mu*mu*.16*(1.-uGiant)*smoothstep(.4, 1., uCol.b);
col += mix(vec3(.30,.20,.08), vec3(.20,.24,.34), max(uHot, blue))*hi*(.35 + uGiant*.5)*uCon*2.;
if (uSpot > .01) {
float s = fbm(q*2.6 + 11. + w*.6) + .12*n3(q*9.) - .06 - .10*abs(abs(q.y)-.33);
float th = mix(.74, .60, uSpot);
float pen = smoothstep(th-.075, th+.02, s), umb = smoothstep(th, th+.09, s);
col *= mix(vec3(1.), vec3(.66,.48,.42), pen*uSpot); col *= mix(vec3(1.), vec3(.55,.42,.40), umb*uSpot);
col += vec3(1.,.75,.45)*smoothstep(th-.11, th-.05, s)*(1.-pen)*hi*.35*uSpot;
if (uFlare > .01) {
float fl = smoothstep(.62, .80, n3(q*4.+vec3(0.,uT*.5,0.)))*smoothstep(th-.09, th, s);
col += vec3(.80,.52,.30)*fl*uFlare*(.8+.2*sin(uT*5.+s*40.));
}
}
float ld = 1. - uLimb*(1.-mu);
col *= ld; col *= pow(vec3(max(mu,.02)), mix(vec3(0.,.10,.24), vec3(.20,.09,0.), max(uHot, blue)));
return col*(1.08 + uHot*.12);
}
void main(){
vec2 p = (gl_FragCoord.xy - uC)/uU;
float r = length(p); vec2 d = p/max(r,1e-4);
vec3 col = space(p);
float R = max(uR, .001);
/* the cold cloud the star is born in */
if (uCloud > .001) {
vec2 q = p*1.15; vec2 w = vec2(n3(vec3(q*1.6, uT*.02)), n3(vec3(q*1.6+5., uT*.02))) - .5;
float a = fbm(vec3(q + w*.9, .3+uT*.008)), b = fbm(vec3(q*2.6 + w*1.5, 2.)), f = ridge(vec3(q*2. + w*2.2, 5.));
float lit = 1./(.35 + r*r*2.2);
float dens = smoothstep(.34, .66, a*.7+b*.3);
vec3 gas = vec3(.055,.030,.040) + vec3(.55,.22,.09)*lit*b*b*1.5 + vec3(.05,.09,.16)*(1.-smoothstep(.0,1.2,r))*(1.-b) + vec3(.34,.16,.08)*pow(f,4.)*lit*.7;
float lane = smoothstep(.50, .66, fbm(vec3(q*1.9 - w, 9.)));
col = mix(col, gas*(1.-.8*lane), clamp(dens*1.25*uCloud + lane*.55*uCloud, 0., .97));
}
/* nebula of a dying Sun-like star: ragged waist ring, thin lobes, knots */
if (uNeb > .001) {
vec2 q = rot(-.45)*p; float N = max(uNebR, .05);
float n1 = fbm(vec3(q*3./N, uT*.01)), f = ridge(vec3(q*4.6/N, 4.));
float e1 = length(q*vec2(1., 1.28))/N + (n1-.47)*.34, e2 = length(q*vec2(1.55,.92))/N + (n1-.47)*.25;
float ring = exp(-pow((e1-.80)/.135, 2.)), outer = exp(-pow((e1-.98)/.09, 2.)), lobe = exp(-pow((e2-1.02)/.11, 2.))*smoothstep(.2,.8,abs(q.y)/N);
float ang = atan(q.y, q.x);
float ray = pow(n3(vec3(cos(ang)*14., sin(ang)*14., e1*2.)), 3.);
float inner = smoothstep(.95,.35,e1);
vec3 c = vec3(.07,.33,.46)*inner*(.3+1.3*f*f) + vec3(.10,.78,.60)*ring*(.15+1.5*f*f);
c += vec3(1.,.28,.20)*outer*(.15+1.4*f*f) + vec3(1.,.55,.20)*exp(-pow((e1-.89)/.05,2.))*ray*1.6;
c += vec3(.75,.15,.35)*lobe*(.2+f) + vec3(.10,.16,.30)*exp(-max(e1-1.,0.)*4.)*n1*.6;
c += vec3(.5,.16,.10)*smoothstep(1.75,1.15,e1)*smoothstep(1.,1.2,e1)*pow(.5+.5*sin(e1*34.+n1*7.),3.)*.35;
col = col*(1.-.3*inner*uNeb) + c*uNeb;
}
/* expanding supernova shell: clumpy, filamented, hollow */
if (uSn > .001) {
float N = max(uSnR, .05); vec2 q = p/N;
float rq = length(q); float warp = (fbm(vec3(d*2.4, uT*.012)) - .47)*.42 + (n3(vec3(d*9., 3.))-.5)*.10;
float e1 = rq + warp;
float z = sqrt(max(1.-min(e1*e1,1.), 0.));
vec3 s = vec3(q, z);
float f1 = ridge(s*3.1 + warp*3. + 1.), f2 = ridge(s*6.2 - warp*4. + 8.);
float fil = pow(f1, 5.)*1.6 + pow(f2, 7.)*1.1;
float body = smoothstep(1.04, .86, e1), rim = exp(-pow((e1-.90)/.09, 2.));
float hue = n3(s*2.2 + 20.);
vec3 fc = mix(vec3(1.,.36,.14), vec3(.20,.85,.66), smoothstep(.46,.68,hue)); fc = mix(fc, vec3(1.,.80,.45), smoothstep(.7,.95,fil));
vec3 c = fc*fil*(body*.55 + rim*1.1) + vec3(.55,.20,.30)*rim*.28 + vec3(.20,.34,.85)*smoothstep(.85,.0,e1)*(.10+.5*fbm(s*3.+uT*.03));
c += vec3(.35,.6,1.)*exp(-pow((e1-1.08)/.03, 2.))*.30*(.4+n3(vec3(d*5.,7.)));
c += vec3(1.,.5,.2)*pow(n3(vec3(d*26., 1.)), 6.)*exp(-pow((e1-1.02)/.09,2.))*1.2;
col = col*(1.-.25*body*uSn) + c*uSn;
}
/* star */
if (uStarA > .001) {
float edge = R; float soft = max(1.6/uU, R*uFuzz*1.5);
if (uFuzz > .001) edge = R*(1. + uFuzz*((fbm(vec3(d*2.2, uT*.04))-.47)*2.3 + (n3(vec3(d*9., uT*.12))-.5)*.5));
float out1 = smoothstep(edge - soft, edge + soft, r);
/* corona, streamers, prominences */
float h = max(r/R - 1., 0.);
float st = fbm(vec3(d*3.2, r/R*.7 - uT*.05)), thin = n3(vec3(d*17., r/R*1.4 - uT*(.12+uHot*.5)));
float cor = exp(-h*mix(7.5, 4.2, uHot))*(.35+1.3*st*st) + exp(-h*1.9)*.16*smoothstep(.45,.85,st);
cor += uHot*(pow(thin,3.)*smoothstep(.3,.8,st)*exp(-h*3.4)*1.7 + exp(-h*2.)*(.14 + .4*st*st));
cor += exp(-h*40.)*.55 + exp(-h*4.5)*(.20 + .22*smoothstep(.72, .98, uCol.b))*(1.-uGiant);
vec3 cc = mix(uCol*vec3(1.,.82,.70), uCol*vec3(.82,.90,1.), max(uHot, smoothstep(.72, .98, uCol.b)));
vec3 glow = cc*cor*uCor*(1.-uGiant*.35);
if (uGiant < .9 && h < .5) {
float pr = smoothstep(.60,.78, n3(vec3(d*3.6, uT*.05 + 4.)));
float loop = pow(ridge(vec3(d*11. , h*16. - uT*.25)), 3.)*exp(-h*9.)*pr;
glow += mix(vec3(1.,.36,.20), uCol, uHot)*loop*(1.6 + uFlare*1.8)*(1.-uGiant)*(1.-uHot*.8);
}
if (uFlare > .01) {
float fa = floor(uT*.22), ph = fract(uT*.22); float an = fract(sin(fa*91.7)*437.5)*6.283;
float da = max(dot(d, vec2(cos(an), sin(an))), 0.);
glow += vec3(1.,.55,.35)*pow(da, 60.)*exp(-h*5.)*smoothstep(0.,.15,ph)*exp(-ph*4.)*uFlare*3.;
}
if (uHot > .01) {
vec2 s = abs(rot(.0)*p)/R; float sp = exp(-s.x*s.x*220.)*exp(-s.y*.9) + exp(-s.y*s.y*220.)*exp(-s.x*.9);
glow += cc*sp*uHot*.5;
}
col += glow*uStarA*out1;
if (r < edge + soft) {
vec2 s = p/max(edge, .001); float rr = min(dot(s,s), 1.); float mu = sqrt(1.-rr);
vec3 sc = surface(vec3(s*(rr > .999 ? 1./length(s) : 1.), mu), mu);
float a = (1.-out1)*uStarA;
a *= 1. - uGiant*.45*smoothstep(.45, 0., mu)*smoothstep(.35,.7, fbm(vec3(s*3., uT*.05)));
col = mix(col, sc, a);
}
}
/* gas the swollen star throws off */
if (uShell > .001 && r > R*.98 && r < R*2.3) {
float x = r/R; float n = fbm(vec3(d*2.6, x*1.3 - uT*.03));
float acc = 0.;
for (int i = 0; i < 3; i++) {
float ph = fract(float(i)/3. + uT*.012), rad = 1.05 + ph*.85;
float nn = n3(vec3(d*(2.+float(i)), float(i)*7.3 + ph));
acc += exp(-pow((x - rad - (n-.47)*.45)/(.06+ph*.11), 2.))*smoothstep(.40,.80,nn)*(1.-ph)*smoothstep(0.,.12,ph);
}
col += uCol*vec3(.95,.60,.45)*(acc*.55 + exp(-(x-1.)*3.2)*n*n*.35)*uShell*uStarA*smoothstep(.98,1.08,x);
}
/* newborn disc (seen nearly edge on) and jets */
if (uDisk > .001) {
vec2 q = rot(.24)*p; float Rd = max(1.08, R*2.2);
float x = abs(q.x)/Rd; float H = (R*.22 + .02 + .17*pow(x,1.5))*(.35+.65*uDisk);
float y = q.y + .12*R + .018*x;
float n = fbm(vec3(q.x*3.4 - sign(q.y)*uT*.02, y*11., 1.)), n2 = n3(vec3(q.x*11. + uT*.06, y*30., 2.));
float ex = smoothstep(1.05, .5, x + (n-.5)*.5);
float lane = smoothstep(1.15, .45, abs(y)/H + (n-.47)*1.1)*ex;
float face = exp(-pow((y/H - 1.18 - (n-.47)*.7)/.42, 2.)) + .55*exp(-pow((y/H + 1.25 + (n-.47)*.7)/.36, 2.));
vec3 lit = mix(vec3(1.,.72,.42), vec3(.75,.30,.14), smoothstep(.0,.7,x))*(1./(.75 + x*x*5.));
col = mix(col, vec3(.050,.022,.016)*(.5+n2), lane*min(uDisk*1.3, .96));
col += lit*face*ex*uDisk*(.35+1.1*n*n2*1.6)*(.45 + .4*smoothstep(R*.7, R*1.4, r));
}
if (uJet > .001) {
vec2 q = rot(.24)*p; float y = abs(q.y + .12*R), L = 1.04;
float wob = (n3(vec3(y*5. - uT*.9, sign(q.y)*3., 0.))-.5)*.07*y;
float x = q.x - wob; float wd = .012 + .030*y;
float kn = pow(.5+.5*cos(y*17. - uT*3.2 + sign(q.y)*1.7), 5.);
float fade = smoothstep(L, .5, y)*smoothstep(R*.45, R*.9 + .05, y);
col += mix(vec3(.45,.70,1.), vec3(1.,.40,.30), smoothstep(.35,1.,y))*(exp(-x*x/(wd*wd))*(.45+1.4*kn) + exp(-x*x/(wd*wd*14.))*.18)*fade*uJet;
float bow = exp(-pow((y - .96 + x*x*3.)/.035, 2.))*smoothstep(.3,.02,abs(x));
col += vec3(.95,.45,.35)*bow*(.3+n3(vec3(q*14.,uT*.2)))*uJet*.8;
}
if (uCloud > .001) { /* a wisp of dust still in front */
float n = fbm(vec3(p*1.7 + vec2(uT*.012, 0.), 14.));
col = mix(col, vec3(.028,.016,.016), smoothstep(.50,.74,n)*smoothstep(.25,.85,r)*uCloud*.85);
}
/* what is left at the centre */
if (uRemA > .001) {
if (uRem < 1.5) { /* white dwarf: a tiny fierce point */
float g = .0011/(r*r + .0007);
vec2 a = abs(p); float sp = exp(-a.x*a.x*5000.)*exp(-a.y*9.) + exp(-a.y*a.y*5000.)*exp(-a.x*9.);
col += (vec3(.55,.70,1.)*(g*.20 + sp*.55 + exp(-r*11.)*.28 + exp(-r*3.5)*.09) + vec3(1.)*smoothstep(.040,.022,r)*1.5)*uRemA;
} else if (uRem < 2.5) { /* neutron star with two sweeping beams */
float ph = uT*2.1; float tilt = sin(ph)*.55 + .25;
vec2 q = rot(tilt)*p; float along = abs(q.y), wd = .012 + along*.12;
float face = .55 + .45*pow(abs(cos(ph)), 2.);
float beam = exp(-q.x*q.x/(wd*wd))*exp(-along*1.5) + exp(-q.x*q.x/(wd*wd*.08))*exp(-along*2.2)*.8;
col += vec3(.42,.66,1.)*beam*face*(.8+.4*n3(vec3(q.x*20., along*9.-uT*5., 0.)))*uRemA;
vec2 t = rot(tilt)*p; float tor = length(t*vec2(1., 3.1));
col += vec3(.35,.55,1.)*exp(-pow((tor-.17 - .02*n3(vec3(d*6., uT)))/.028, 2.))*.5*uRemA;
col += (vec3(.6,.75,1.)*.0016/(r*r+.001)*.35 + vec3(1.)*smoothstep(.036,.018,r)*2.)*uRemA;
} else { /* black hole: shadow, photon ring, the far side of the disc bent over it */
vec2 q = rot(-.2)*p; float s = .17, l = length(q);
vec2 f = vec2(q.x, q.y*5.2); float fr = length(f)/s; float an = atan(f.y, f.x);
float tex = .45 + .9*n3(vec3(cos(an + uT*.7/max(fr*.6,1.))*fr*2.4, sin(an + uT*.7/max(fr*.6,1.))*fr*2.4, fr*5.));
float dop = 1. + .75*clamp(-q.x/(s*2.), -1., 1.);
float disc = smoothstep(1.15,1.55,fr)*smoothstep(3.7,2.0,fr);
float back = l/s; float arc = smoothstep(1.06,1.18,back)*smoothstep(2.0,1.22,back)*smoothstep(-.35,.5,q.y/l);
float under = exp(-pow((back-1.17)/.08,2.))*smoothstep(.1,-.6,q.y/l);
float ba = atan(q.y,q.x); float tex2 = .5 + .8*n3(vec3(cos(ba - uT*.25)*3., sin(ba - uT*.25)*3., back*11.));
col = mix(col, vec3(0.), smoothstep(s*1.03, s*.97, l)*uRemA);
col += vec3(1.,.58,.22)*(arc*tex2*1.05 + under*.45)*dop*uRemA;
col += vec3(1.,.86,.62)*exp(-pow((back-1.045)/.022,2.))*.95*uRemA*(.7+.3*dop);
float front = (q.y < 0. || l > s*1.04) ? 1. : 0.;
col += mix(vec3(1.,.45,.14), vec3(1.,.90,.70), smoothstep(2.6,1.3,fr))*disc*tex*dop*front*uRemA;
col += vec3(.25,.12,.06)*exp(-l*4.5)*(1.-smoothstep(s*1.03, s*.97, l))*uRemA;
}
}
if (uFlash > .001) {
float ray = pow(n3(vec3(d*9., uT*.3)), 3.);
col += (vec3(1.,.97,.92)*exp(-r*r*7.)*2.4 + vec3(.55,.70,1.)*(exp(-r*1.8) + ray*exp(-r*1.2)*1.2))*uFlash;
}
col = mix(col, .78 + .22*(1.-exp(-(col-.78)/.22)), step(.78, col));
col += (texture2D(tN, gl_FragCoord.xy/256.).r - .5)/255.;
gl_FragColor = vec4(col, 1.);
}`;

  /* noise (two shifted channels for 3D value noise) and cellular noise, both tiling */
  function textures() {
    let s = 9;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, N = 256;
    const v = new Uint8Array(N * N), noise = new Uint8Array(N * N * 4), cell = new Uint8Array(N * N * 4);
    for (let i = 0; i < v.length; i++) v[i] = rnd() * 256;
    const C = 16, pts = [];
    for (let i = 0; i < C * C; i++) pts.push([rnd(), rnd(), rnd()]);
    for (let y = 0, o = 0; y < N; y++) for (let x = 0; x < N; x++, o += 4) {
      noise[o] = v[y * N + x]; noise[o + 1] = v[((y - 17 + N) % N) * N + ((x - 37 + N) % N)]; noise[o + 3] = 255;
      const fx = x / N * C, fy = y / N * C, X = fx | 0, Y = fy | 0;
      let a = 9, b = 9, id = 0;
      for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
        const p = pts[((Y + j + C) % C) * C + ((X + i + C) % C)], d = Math.hypot(X + i + p[0] - fx, Y + j + p[1] - fy);
        if (d < a) { b = a; a = d; id = p[2]; } else if (d < b) b = d;
      }
      cell[o] = Math.min(255, a * 200); cell[o + 1] = Math.min(255, (b - a) * 260); cell[o + 2] = id * 255; cell[o + 3] = 255;
    }
    return [noise, cell];
  }
  let tex = null;


  /* The giants' surface, baked by tools/films/bake-sun-giant.py (about 1.6 MB), fetched only when a cool giant is
     first shown. Until it is there, or if it cannot be had, the procedural face stays. */
  const GIANT = "./assets/films/data/hd/sun-giant.vol";
  let giantMap = null;   // promise of a 512 x 256 RGBA map
  function loadGiant() {
    if (!giantMap) giantMap = (async () => {
      const get = async (u) => { const r = await (global.SkyPacks ? global.SkyPacks.fetch(u) : global.fetch(u)); if (!r.ok) throw new Error(u + " " + r.status); return r; };
      const meta = await (await get(GIANT + ".json")).json();
      let buf = new Uint8Array(await (await get(GIANT + ".bin")).arrayBuffer());
      if (buf[0] === 0x1f && buf[1] === 0x8b) buf = new Uint8Array(await new global.Response(new global.Blob([buf]).stream().pipeThrough(new global.DecompressionStream("gzip"))).arrayBuffer());
      const [W, H, D] = meta.size, out = new Uint8Array(512 * 256 * 4);
      if (buf.length < W * H * D) throw new Error("short volume");
      for (let y = 0; y < 256; y++) {
        const fy = clamp((y + .5) * H / 256 - .5, 0, H - 1), y0 = fy | 0, y1 = Math.min(H - 1, y0 + 1), ty = fy - y0;
        for (let x = 0; x < 512; x++) {
          const fx = ((x + .5) * W / 512 - .5 + W) % W, x0 = fx | 0, x1 = (x0 + 1) % W, tx = fx - x0, o = (y * 512 + x) * 4;
          for (let c = 0; c < 3; c++) { const b = ((c * D / 3) | 0) * W * H; out[o + c] = mix(mix(buf[b + y0 * W + x0], buf[b + y0 * W + x1], tx), mix(buf[b + y1 * W + x0], buf[b + y1 * W + x1], tx), ty); }
          out[o + 3] = 255;
        }
      }
      /* what ALMA and the VLTI see is soft: a few wide blobs, no sharp lanes. Blur the run, then restore its range */
      const line = new Float32Array(512);
      for (let c = 0; c < 3; c++) for (let pass = 0; pass < 2; pass++) {
        for (let y = 0; y < 256; y++) { for (let x = 0; x < 512; x++) line[x] = out[(y * 512 + x) * 4 + c]; for (let x = 0; x < 512; x++) { let a = 0; for (let k = -7; k <= 7; k++) a += line[(x + k + 512) % 512]; out[(y * 512 + x) * 4 + c] = a / 15; } }
        for (let x = 0; x < 512; x++) { for (let y = 0; y < 256; y++) line[y] = out[(y * 512 + x) * 4 + c]; for (let y = 0; y < 256; y++) { let a = 0; for (let k = -7; k <= 7; k++) a += line[clamp(y + k, 0, 255)]; out[(y * 512 + x) * 4 + c] = a / 15; } }
      }
      for (let i = 0; i < out.length; i += 4) for (let c = 0; c < 3; c++) out[i + c] = clamp(132 + (out[i + c] - 132) * 1.25, 0, 255);
      return out;
    })();
    return giantMap;
  }

  function mount(over) {
    if (!over || !over.parentNode) return null;
    const cv = document.createElement("canvas");
    cv.id = "life-gl"; cv.setAttribute("aria-hidden", "true");
    cv.style.cssText = "position:absolute;inset:0;width:100%;height:100%;border-radius:12px;background:#02030a;pointer-events:none";
    let gl = null;
    try { gl = cv.getContext("webgl", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "default" }); } catch (e) { /* none */ }
    if (!gl) return null;
    const release = () => { const x = gl.getExtension("WEBGL_lose_context"); if (x) x.loseContext(); };
    const hi = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
    const prog = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, hi && hi.precision ? FS : FS.replace("highp", "mediump")]]) {
      const sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh); gl.attachShader(prog, sh);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn("star-life-view: " + gl.getProgramInfoLog(prog)); release(); return null; }
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, "a"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    tex = tex || textures();
    tex.forEach((data, i) => {
      gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    });
    const u = {};
    for (let i = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const n = gl.getActiveUniform(prog, i).name; u[n] = gl.getUniformLocation(prog, n); }
    gl.uniform1i(u.tN, 0); gl.uniform1i(u.tC, 1); gl.uniform1i(u.tG, 2);
    gl.activeTexture(gl.TEXTURE2); const gTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, gTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128, 128, 128, 255]));
    let mapped = false, asked = false;
    function wantGiant() {
      if (asked || !P || P.giant < .05 || !global.fetch || !global.DecompressionStream) return;
      asked = true;
      loadGiant().then((data) => {
        if (dead) return;
        gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, gTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 512, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        mapped = true; frame();
      }).catch(() => { /* the procedural face stays */ });
    }

    over.parentNode.insertBefore(cv, over);
    over.style.background = "transparent";
    let P = null, label = "", still = false, raf = 0, last = 0, clock = 7, dead = false, onLost = null;

    function frame() {
      const W = over.clientWidth, H = over.clientHeight;
      if (!P || !W || !H || dead) return;
      const dpr = Math.min(1.5, global.devicePixelRatio || 1), w = Math.round(W * dpr), h = Math.round(H * dpr);
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; overlay(); }
      const L = layout(W, H, P);
      gl.viewport(0, 0, w, h);
      gl.uniform2f(u.uC, L.cx * dpr, (H - L.cy) * dpr); gl.uniform1f(u.uU, L.unit * dpr); gl.uniform1f(u.uT, still ? 7 : clock);
      gl.uniform3fv(u.uCol, P.color);
      const f = { uR: P.rs, uCell: P.cell, uCon: P.contrast, uLimb: P.limb, uSpot: P.spot, uFlare: P.flare, uFuzz: P.fuzz * (1 + .7 * P.sup - .5 * P.calm), uCor: P.corona, uHot: P.hot, uGiant: P.giant, uShell: P.shell * (1 - .5 * P.calm), uCloud: P.cloud,
        uDisk: P.disk, uJet: P.jet, uStarA: P.starA, uSup: P.sup, uCalm: P.calm, uMap: mapped ? 1 : 0, uNeb: P.neb, uNebR: P.nebR, uSn: P.sn, uSnR: P.snR, uFlash: P.flash, uRem: P.rem, uRemA: P.remA };
      for (const n in f) gl.uniform1f(u[n], f[n]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    /* "Sun today": a disc (or, when larger than the view, its edge) beside the star, or a dot with a leader line */
    function overlay() {
      const W = over.clientWidth, H = over.clientHeight;
      if (!P || !W || !H) return;
      const dpr = Math.min(2, global.devicePixelRatio || 1);
      over.width = Math.round(W * dpr); over.height = Math.round(H * dpr);
      const g = over.getContext("2d");
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (P.sunA < .02) return;
      const { sun } = layout(W, H, P);
      g.globalAlpha = P.sunA;
      g.font = '600 10px "JetBrains Mono", monospace';
      const tw = g.measureText(label).width;
      let lx, ly = H - 9, ax, ay;
      if (sun.dot) {
        g.fillStyle = "#ffe9b0"; g.shadowColor = "#ffd27a"; g.shadowBlur = 7;
        g.beginPath(); g.arc(sun.x, sun.y, sun.r, 0, 7); g.fill(); g.shadowBlur = 0;
        lx = Math.min(W - tw - 8, sun.x + 8); ax = sun.x + 2; ay = sun.y + 4;
      } else if (sun.r < Math.min(H * .2, layout(W, H, P).r * 1.7)) {
        const gr = g.createRadialGradient(sun.x, sun.y, 0, sun.x, sun.y, sun.r);
        gr.addColorStop(0, "#fff6dc"); gr.addColorStop(.75, "#ffdf9a"); gr.addColorStop(1, "#e9a64c");
        g.shadowColor = "rgba(255,200,100,.55)"; g.shadowBlur = 8;
        g.fillStyle = gr; g.beginPath(); g.arc(sun.x, sun.y, sun.r, 0, 7); g.fill(); g.shadowBlur = 0;
        lx = clamp(sun.x - tw / 2, 8, W - tw - 8); ly = Math.min(H - 9, sun.y + sun.r + 17);
      } else {   // much bigger than the star: a fine ring, often only its edge
        ly = Math.min(H - 9, sun.y + sun.r + 15);
        g.strokeStyle = "rgba(255,214,140,.85)"; g.lineWidth = 1.2; g.fillStyle = "rgba(255,200,110,.07)";
        g.beginPath(); g.arc(sun.x, sun.y, sun.r, 0, 7); g.fill(); g.stroke();
        lx = clamp(sun.x - tw / 2, 8, W - tw - 8);
      }
      if (ax != null) {
        g.strokeStyle = "rgba(223,188,114,.7)"; g.lineWidth = .8;
        g.beginPath(); g.moveTo(ax, ay); g.lineTo(clamp(ax + 8, lx, lx + tw), ly - 11); g.stroke();
      }
      g.lineWidth = 3; g.strokeStyle = "rgba(4,6,12,.9)"; g.fillStyle = "#DFBC72";
      g.strokeText(label, lx, ly); g.fillText(label, lx, ly);
      g.globalAlpha = 1;
    }
    const wanted = () => !dead && !still && document.visibilityState !== "hidden";
    function loop(now) {
      raf = 0;
      if (!wanted()) return;
      raf = global.requestAnimationFrame(loop);
      if (now - last < 32) return;   // about 30 a second: the phone stays cool
      clock += Math.min(.1, last ? (now - last) / 1000 : 0); last = now;
      frame();
    }
    const run = () => { if (wanted()) { if (!raf) { last = 0; raf = global.requestAnimationFrame(loop); } } else if (raf) { global.cancelAnimationFrame(raf); raf = 0; } };
    const redraw = () => { overlay(); frame(); run(); };
    const onResize = () => { if (P) redraw(); };
    document.addEventListener("visibilitychange", run);
    global.addEventListener("resize", onResize);
    api.live++;

    const view = {
      canvas: cv,
      get running() { return !!raf; },
      set onlost(f) { onLost = f; },
      set(model, opts) {
        P = params(model); label = (opts && opts.label) || ""; still = !!(opts && opts.still);
        wantGiant();
        redraw();
        return P;
      },
      destroy() {
        if (dead) return;
        dead = true; run(); api.live--;
        document.removeEventListener("visibilitychange", run);
        global.removeEventListener("resize", onResize);
        cv.removeEventListener("webglcontextlost", lost);
        release(); cv.remove(); over.style.background = "";
      },
    };
    const lost = () => { view.destroy(); if (onLost) onLost(); };
    cv.addEventListener("webglcontextlost", lost);
    return view;
  }

  const api = { params, layout, tempColor, mount, live: 0 };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.SkyStarLifeView = api;
})(typeof window !== "undefined" ? window : globalThis);
