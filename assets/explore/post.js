/* SKY-171: the camera of a racing game. The finished picture of the world is copied once, with its smaller copies, and drawn
   again with glare around bright things, shafts of light from the Sun, blur towards the edges at full boost and darker corners.
   The cabin is drawn afterwards, so it stays sharp. One copy and one pass: cheap enough for a good phone. */
(function () {
  "use strict";
  const T = window.THREE;
  class Post {
    constructor() {
      this.on = true; this.size = new T.Vector2(); this.v = new T.Vector3(); this.zero = new T.Vector2();
      this.u = { uPic: { value: null }, uPx: { value: new T.Vector2(1, 1) }, uLight: { value: new T.Vector3(0, 0, 0) }, uTone: { value: new T.Color(1, 1, 1) }, uRush: { value: 0 }, uGlow: { value: 1 }, uHurt: { value: 0 } };
      const mat = new T.ShaderMaterial({ glslVersion: T.GLSL3, depthTest: false, depthWrite: false, toneMapped: false, uniforms: this.u, vertexShader: "out vec2 v; void main(){ v = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }",
        fragmentShader: `precision highp float; uniform sampler2D uPic; uniform vec2 uPx; uniform vec3 uLight, uTone; uniform float uRush, uGlow, uHurt; in vec2 v; out vec4 o;
        vec3 hot(vec3 c){ float l = max(c.r, max(c.g, c.b)); return c * smoothstep(.80, 1., l); }
        float noise(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
        void main(){
          vec2 c = v - vec2(.5, .54), asp = vec2(uPx.y / uPx.x, 1.); float r = length(c * asp), n = noise(gl_FragCoord.xy); vec3 col = texture(uPic, v).rgb;
          // rush: the edges stream past, the middle stays sharp
          float k = uRush * smoothstep(.16, .95, r) * .085; if (k > .0006) { vec3 s = vec3(0.); for (int i = 0; i < 10; i++) { float t = (float(i) + n) / 10.; s += textureLod(uPic, v - c * k * t, 0.).rgb; } col = s / 10.; }
          // glare: three sizes of the smaller copies, each read at eight points so that their pixels do not show
          vec3 g = vec3(0.); for (int l = 0; l < 3; l++) { float lod = 3. + float(l) * 1.3, w = exp2(lod) * 1.1; for (int i = 0; i < 8; i++) { float a = (float(i) + n) * .7854; g += hot(textureLod(uPic, v + vec2(cos(a), sin(a)) * w * uPx, lod).rgb) * (.5 - .1 * float(l)); } } g = g / 8. * .30 * uGlow; col = 1. - (1. - min(col, 1.)) * (1. - min(g * (1. - .7 * max(col.r, max(col.g, col.b))), 1.));   // screened, so that wide bright ground keeps its detail
          // light shafts, broken by ridges and clouds between the eye and the Sun
          if (uLight.z > .01) { vec2 d = (uLight.xy - v) / 18.; float s = 0., w = 1., all = 0.; for (int i = 0; i < 18; i++) { vec2 p = v + d * (float(i) + n); vec3 q = textureLod(uPic, clamp(p, .002, .998), 2.).rgb; float in1 = step(0., p.x) * step(p.x, 1.) * step(0., p.y) * step(p.y, 1.); s += smoothstep(.62, 1., dot(q, vec3(.3, .5, .2))) * w * in1; all += w; w *= .93; }
            float far = length((v - uLight.xy) * asp); col = 1. - (1. - col) * (1. - min(uTone * s / all * uLight.z * .30 * exp(-far * 2.2), vec3(1.))); }
          float l = dot(col, vec3(.3, .59, .11)); col = mix(vec3(l), col, 1.07); col = mix(col, col * col * (3. - 2. * col), .16);
          col *= 1. - .34 * smoothstep(.42, 1.12, r); col = mix(col, vec3(l * 1.1, l * .25, l * .18), uHurt * .5 * smoothstep(.2, .9, r)); o = vec4(col + (n - .5) / 255., 1.);
        }` });
      this.scene = new T.Scene(); const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); const m = new T.Mesh(g, mat); m.frustumCulled = false; this.scene.add(m); this.cam = new T.Camera();
    }
    /* sun: direction in the picture; o: rush 0..1, hurt 0..1, sunlit 0..1 */
    draw(renderer, cam, sun, tone, o) {
      if (!this.on) return; const s = renderer.getDrawingBufferSize(this.size), u = this.u;
      if (!this.tex || this.tex.image.width !== s.x || this.tex.image.height !== s.y) { if (this.tex) this.tex.dispose(); const t = this.tex = new T.FramebufferTexture(s.x, s.y, T.RGBAFormat); t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.needsUpdate = true; u.uPic.value = t; u.uPx.value.set(1 / s.x, 1 / s.y); }
      renderer.copyFramebufferToTexture(this.zero, this.tex);
      { const gl = renderer.getContext(); renderer.state.bindTexture(gl.TEXTURE_2D, renderer.properties.get(this.tex).__webglTexture); gl.generateMipmap(gl.TEXTURE_2D); renderer.state.unbindTexture(); }   // three.js copies only the full size
      const v = this.v.copy(sun).applyQuaternion(cam.quaternion.clone().invert()), front = -v.z;
      if (front > 0.05 && sun.y > -0.03) { const f = 1 / Math.tan(cam.fov * Math.PI / 360), x = v.x / front * f / cam.aspect * 0.5 + 0.5, y = v.y / front * f * 0.5 + 0.5, out = Math.max(0, Math.abs(x - 0.5) - 0.5, Math.abs(y - 0.5) - 0.5); u.uLight.value.set(x, y, o.sunlit * Math.max(0, 1 - out * 3)); } else u.uLight.value.z = 0;
      u.uTone.value.copy(tone); u.uRush.value = o.rush; u.uHurt.value = o.hurt; renderer.render(this.scene, this.cam);
    }
  }
  window.ExplorePost = Post;
})();
