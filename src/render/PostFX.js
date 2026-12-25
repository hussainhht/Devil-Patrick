// Lightweight cinematic pass: HDR scene -> quarter-res bloom (two blur sizes) -> one composite with
// vignette, impact aberration, radial streaks and the bullet-time grade. Roughly a third of the cost
// of a full UnrealBloom chain, which matters on integrated GPUs. Skipped entirely on Low quality.
import * as THREE from 'three';

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const target = (samples = 0, depth = false) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples, depthBuffer: depth, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter });

export class PostFX {
  constructor(renderer) {
    this.renderer = renderer;
    this.enabled = false; this.pulseV = 0; this.slowV = 0; this.speedV = 0;
    this.scene = target(4, true);
    this.a = [target(), target()]; this.b = [target(), target()];
    const mat = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false });
    this.bright = mat(`uniform sampler2D tMap; uniform vec2 uPx; varying vec2 vUv;
      vec3 s(vec2 o){ return min(texture2D(tMap, vUv + o*uPx).rgb, vec3(1.4)); }
      void main(){ vec3 c = (s(vec2(-1.,-1.)) + s(vec2(1.,-1.)) + s(vec2(-1.,1.)) + s(vec2(1.,1.))) * .25;
        float l = max(c.r, max(c.g, c.b)), sat = l - min(c.r, min(c.g, c.b));
        // favour saturated light (neon, magic, fire) over plain bright sand and white walls
        float k = smoothstep(.95, 1.5, l*.85 + sat*.62);
        gl_FragColor = vec4(c*k, 1.); }`, { tMap: { value: null }, uPx: { value: new THREE.Vector2() } });
    this.blur = mat(`uniform sampler2D tMap; uniform vec2 uDir; varying vec2 vUv;
      void main(){ vec3 c = texture2D(tMap, vUv).rgb * .227;
        c += (texture2D(tMap, vUv + uDir*1.385).rgb + texture2D(tMap, vUv - uDir*1.385).rgb) * .316;
        c += (texture2D(tMap, vUv + uDir*3.231).rgb + texture2D(tMap, vUv - uDir*3.231).rgb) * .0703;
        gl_FragColor = vec4(c, 1.); }`, { tMap: { value: null }, uDir: { value: new THREE.Vector2() } });
    this.final = mat(`uniform sampler2D tScene, tA, tB; uniform float uPulse, uSlow, uSpeed, uTime, uAspect; varying vec2 vUv;
      float hash(float n){ return fract(sin(n)*43758.5453); }
      void main(){
        vec2 q = vUv - .5; float r = length(q*vec2(uAspect, 1.)) ;
        vec2 ab = q * r * (.012*uPulse + .006*uSlow);
        vec3 c;
        if (uPulse + uSlow > .01) c = vec3(texture2D(tScene, vUv + ab).r, texture2D(tScene, vUv).g, texture2D(tScene, vUv - ab).b);
        else c = texture2D(tScene, vUv).rgb;
        c += texture2D(tA, vUv).rgb*.34 + texture2D(tB, vUv).rgb*.42;
        // soft shoulder: stacked additive magic keeps its hue instead of clipping to white
        float pk = max(c.r, max(c.g, c.b)); if (pk > .85) c *= (.85 + (1. - exp(-(pk - .85)*1.1))*.15) / pk;
        // bullet time: cool, desaturated, darker edges
        float g = dot(c, vec3(.2126,.7152,.0722));
        c = mix(c, mix(vec3(g), c, .45) * vec3(.72, 1.02, 1.12), uSlow*.85);
        // comic speed lines at the rim
        float ang = atan(q.y, q.x*uAspect), cell = floor(ang*26.);
        float line = step(.72, hash(cell + floor(uTime*14.)*7.)) * smoothstep(.55, .95, r + hash(cell)*.14);
        c += vec3(.75,.95,1.) * line * .16 * max(uSpeed, uPulse*.8);
        c *= 1. - smoothstep(.45, 1.15, r) * (.26 + uSlow*.4);
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`, { tScene: { value: null }, tA: { value: null }, tB: { value: null }, uPulse: { value: 0 }, uSlow: { value: 0 }, uSpeed: { value: 0 }, uTime: { value: 0 }, uAspect: { value: 1.78 } });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.final); this.quad.frustumCulled = false;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.size = new THREE.Vector2();
  }

  /**
   * Cost of the scene buffer, the main expense of this pass on integrated GPUs: multisampling (4, 2
   * or 0) and `packed`, a 32-bit HDR format with half the bandwidth and slightly coarser gradients.
   */
  setDetail(samples, packed) {
    const t = this.scene.texture;
    packed = packed && this.renderer.extensions.has('EXT_color_buffer_float');
    const type = packed ? THREE.UnsignedInt101111Type : THREE.HalfFloatType;
    if (this.scene.samples === samples && t.type === type) return;
    this.scene.samples = samples; t.type = type; t.format = packed ? THREE.RGBFormat : THREE.RGBAFormat;
    this.scene.dispose(); // reallocated on the next render
  }

  /** One-shot impact kick (0..1). */
  pulse(x) { this.pulseV = Math.max(this.pulseV, x); }
  clear() { this.pulseV = this.slowV = this.speedV = 0; }

  update(dt, { slow = false, speed = 0, calm = false } = {}) {
    this.pulseV = Math.max(0, this.pulseV - dt * 2.6);
    this.slowV += ((slow ? 1 : 0) - this.slowV) * Math.min(1, dt * 9);
    this.speedV += (speed - this.speedV) * Math.min(1, dt * 7);
    const u = this.final.uniforms, k = calm ? 0.25 : 1;
    u.uPulse.value = this.pulseV * k; u.uSlow.value = this.slowV; u.uSpeed.value = calm ? 0 : this.speedV; u.uTime.value += dt;
  }

  resize() {
    this.renderer.getDrawingBufferSize(this.size);
    const { x, y } = this.size;
    if (this.scene.width === x && this.scene.height === y) return;
    this.scene.setSize(x, y);
    const w = Math.max(2, x >> 2), h = Math.max(2, y >> 2);
    for (const t of this.a) t.setSize(w, h);
    for (const t of this.b) t.setSize(w >> 1, h >> 1);
    this.final.uniforms.uAspect.value = x / y;
  }

  _pass(material, out) { this.quad.material = material; this.renderer.setRenderTarget(out); this.renderer.render(this.quad, this.cam); }
  _blur(src, pair) {
    const u = this.blur.uniforms, [p, q] = pair;
    u.tMap.value = src; u.uDir.value.set(1 / p.width, 0); this._pass(this.blur, q);
    u.tMap.value = q.texture; u.uDir.value.set(0, 1 / p.height); this._pass(this.blur, p);
  }

  render(scene, camera) {
    const r = this.renderer;
    if (!this.enabled) { r.setRenderTarget(null); r.render(scene, camera); return; }
    this.resize();
    // keep renderer.info describing the whole frame for the F3 overlay and the perf tests
    const auto = r.info.autoReset; r.info.autoReset = false; r.info.reset();
    r.setRenderTarget(this.scene); r.render(scene, camera);
    const shadows = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
    this.bright.uniforms.tMap.value = this.scene.texture; this.bright.uniforms.uPx.value.set(1 / this.size.x, 1 / this.size.y);
    this._pass(this.bright, this.a[0]);
    this._blur(this.a[0].texture, this.a);
    this._blur(this.a[0].texture, this.b);
    const u = this.final.uniforms; u.tScene.value = this.scene.texture; u.tA.value = this.a[0].texture; u.tB.value = this.b[0].texture;
    this._pass(this.final, null);
    r.shadowMap.autoUpdate = shadows; r.info.autoReset = auto;
  }
}
