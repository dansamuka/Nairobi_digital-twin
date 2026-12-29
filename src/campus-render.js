// Progressive renderer for the static campus scene. Orbiting draws one ordinary
// frame. When the camera rests, many frames are averaged with a jittered camera,
// a jittered sun (soft penumbrae) and shadow-tested sky directions (true ambient
// occlusion). One light and one shadow map are reused, so no extra GPU memory
// is needed for lights and moving stays cheap.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { lightState } from './realism.js';

const vertexShader = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

export function createProgressiveRenderer({ renderer, scene, camera, sun, controls, onPresent = () => {}, minShadow = 150, maxShadow = 560, overlay = null }) {
  const gl = renderer.getContext();
  const floatOk = !!gl.getExtension('EXT_color_buffer_float');
  const halfOk = floatOk || !!gl.getExtension('EXT_color_buffer_half_float');
  const coarse = globalThis.matchMedia?.('(pointer: coarse)').matches;
  let limit = coarse ? 36 : 72; // multiples of three: one sun, two sky samples
  const accumulationType = floatOk ? THREE.FloatType : THREE.HalfFloatType;
  const plain = { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, type: accumulationType };
  const colour = halfOk ? new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }) : null;
  // Depth of the still scene, kept so that moving traffic passes behind buildings.
  if (colour && overlay) { colour.depthTexture = new THREE.DepthTexture(1, 1); colour.depthTexture.type = THREE.UnsignedIntType; }
  const still = halfOk ? new THREE.WebGLRenderTarget(1, 1, { ...plain, type: THREE.HalfFloatType }) : null;
  let previous = halfOk ? new THREE.WebGLRenderTarget(1, 1, plain) : null, next = halfOk ? new THREE.WebGLRenderTarget(1, 1, plain) : null;
  const blend = new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms: { a: { value: null }, b: { value: null }, k: { value: 1 } }, vertexShader, toneMapped: false, depthTest: false, depthWrite: false,
    // Clamp fireflies from the sun disc and mirrored glass before averaging.
    fragmentShader: 'varying vec2 vUv; uniform sampler2D a,b; uniform float k; void main(){ gl_FragColor=vec4(mix(texture2D(a,vUv).rgb,min(max(texture2D(b,vUv).rgb,0.),vec3(12.)),k),1.); }'
  }));
  const output = new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms: { a: { value: null }, b: { value: null }, k: { value: 0 }, d: { value: null } }, vertexShader,
    depthTest: true, depthFunc: THREE.AlwaysDepth, depthWrite: true,
    fragmentShader: `varying vec2 vUv; uniform sampler2D a,b; uniform float k; ${overlay ? 'uniform highp sampler2D d;' : ''}
      float n(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
      void main(){ vec3 c=mix(min(texture2D(a,vUv).rgb,vec3(12.)),texture2D(b,vUv).rgb,k);
        vec2 q=vUv-.5; c*=1.-dot(q,q)*.34;
        float l=dot(c,vec3(.2126,.7152,.0722)); c=max(mix(vec3(l),c,1.08),0.)*vec3(1.045,1.,.93);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb+=(n(gl_FragCoord.xy)-.5)/255.;
        ${overlay ? 'gl_FragDepth=texture2D(d,vUv).r;' : ''} }`
  }));

  const daylight = { direction: new THREE.Vector3(.3, .8, -.3), color: new THREE.Color(1, 1, 1), intensity: 3, sky: new THREE.Color(.75, .86, 1), skyIntensity: 1, fill: .34 };
  const direction = new THREE.Vector3(), tangent = new THREE.Vector3(), bitangent = new THREE.Vector3(), fitted = { x: Infinity, z: 0, size: 0 };
  const reach = Math.max(720, maxShadow * 1.3); // the sun stands clear of the whole shadowed area
  let sample = 0, timer = 0, frame = 0, width = 1, height = 1, enabled = true, slow = 0, shown = 0, ready = false;

  function aim(dir) { sun.position.copy(sun.target.position).addScaledVector(dir, reach); sun.updateMatrixWorld(); sun.target.updateMatrixWorld(); }
  // Fit shadow texels to the area being viewed: sharp at the fountain, broad overhead.
  function fit() {
    const size = THREE.MathUtils.clamp(camera.position.distanceTo(controls.target) * 1.35, minShadow, maxShadow), t = controls.target;
    if (Math.hypot(t.x - fitted.x, t.z - fitted.z) < size * .06 && Math.abs(size / fitted.size - 1) < .12) return;
    Object.assign(fitted, { x: t.x, z: t.z, size });
    sun.target.position.set(t.x, 0, t.z);
    Object.assign(sun.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 1, far: Math.max(1700, reach * 2.3) });
    sun.shadow.camera.updateProjectionMatrix(); renderer.shadowMap.needsUpdate = true;
  }
  function restore() {
    lightState.indirect.value = 1; lightState.directSpecular.value = 1; lightState.night.value = daylight.night || 0; camera.clearViewOffset();
    sun.color.copy(daylight.color); sun.intensity = daylight.intensity; aim(daylight.direction);
  }
  function drawOverlay() {
    if (!overlay?.visible) return;
    const { indirect, directSpecular } = lightState, was = [indirect.value, directSpecular.value], shift = camera.view?.enabled ? { ...camera.view } : null;
    indirect.value = directSpecular.value = 1; if (shift) camera.clearViewOffset();
    renderer.autoClear = false; renderer.setRenderTarget(null); renderer.render(overlay, camera); renderer.autoClear = true;
    [indirect.value, directSpecular.value] = was; if (shift) camera.setViewOffset(shift.fullWidth, shift.fullHeight, shift.offsetX, shift.offsetY, shift.width, shift.height);
  }
  function present(k) {
    const u = output.material.uniforms; shown = k; ready = true; u.a.value = still.texture; u.b.value = previous.texture; u.k.value = k; if (overlay) u.d.value = colour.depthTexture;
    renderer.setRenderTarget(null); output.render(renderer); drawOverlay();
  }
  function stop() { clearTimeout(timer); cancelAnimationFrame(frame); timer = frame = 0; sample = 0; }

  function draw() {
    const wasRefining = sample > 0; stop(); delete renderer.domElement.dataset.refined; fit(); restore();
    if (wasRefining) renderer.shadowMap.needsUpdate = true;
    if (!halfOk) { renderer.setRenderTarget(null); renderer.render(scene, camera); drawOverlay(); onPresent(); return; }
    renderer.setRenderTarget(colour); renderer.render(scene, camera);
    blend.material.uniforms.a.value = blend.material.uniforms.b.value = colour.texture; blend.material.uniforms.k.value = 1;
    renderer.setRenderTarget(still); blend.render(renderer); present(0); onPresent();
    if (enabled) timer = setTimeout(() => { frame = requestAnimationFrame(refine); }, 160);
  }
  function refine() {
    const started = performance.now(), i = sample, group = Math.floor(i / 3), isSun = i % 3 === 0;
    const u = halton(i + 1, 2), v = halton(i + 1, 3);
    camera.setViewOffset(width, height, u - .5, v - .5, width, height);
    if (isSun) {
      // Slightly wider than the real 0.27 degree solar radius to include haze.
      direction.copy(daylight.direction).normalize(); tangent.set(0, 1, 0).cross(direction).normalize(); bitangent.crossVectors(direction, tangent);
      const r = Math.sqrt(halton(group + 1, 2)) * .009, a = halton(group + 1, 3) * Math.PI * 2;
      direction.addScaledVector(tangent, Math.cos(a) * r).addScaledVector(bitangent, Math.sin(a) * r).normalize();
      sun.color.copy(daylight.color); sun.intensity = daylight.intensity * 3; lightState.directSpecular.value = 1;
    } else {
      const j = group * 2 + (i % 3), y = .09 + .91 * halton(j, 2), a = halton(j, 3) * Math.PI * 2, r = Math.sqrt(1 - y * y);
      direction.set(Math.cos(a) * r, y, Math.sin(a) * r); sun.color.copy(daylight.sky);
      // Uniform hemisphere: mean cosine 1/2, and two of every three frames.
      sun.intensity = daylight.skyIntensity * (1 - daylight.fill) * 2 * 1.5; lightState.directSpecular.value = 0;
    }
    lightState.indirect.value = daylight.fill; aim(direction); renderer.shadowMap.needsUpdate = true;
    renderer.setRenderTarget(colour); renderer.render(scene, camera);
    blend.material.uniforms.a.value = previous.texture; blend.material.uniforms.b.value = colour.texture; blend.material.uniforms.k.value = 1 / (i + 1);
    renderer.setRenderTarget(next); blend.render(renderer); [previous, next] = [next, previous]; sample++;
    if (sample % 3 === 0) present(THREE.MathUtils.smoothstep(sample, 0, 18));
    camera.clearViewOffset();
    // Give up some samples on slow devices instead of holding the GPU.
    if (performance.now() - started > 90 && ++slow > 4) limit = Math.min(limit, 24);
    if (sample < limit && enabled) frame = requestAnimationFrame(refine);
    else { const done = sample; present(1); restore(); renderer.shadowMap.needsUpdate = true; frame = 0; sample = 0; renderer.domElement.dataset.refined = String(done); }
  }
  // One step of moving traffic: reuse the still image and redraw only vehicles.
  function animate() {
    if (!enabled || !overlay) return;
    if (!halfOk) draw(); else if (ready) present(shown);
  }
  return {
    draw, daylight, animate,
    setDaylight(values) { Object.assign(daylight, values); daylight.direction.normalize(); fitted.x = Infinity; },
    invalidate() { renderer.shadowMap.needsUpdate = true; },
    setSize(w, h) {
      const p = renderer.getPixelRatio(); width = Math.max(1, Math.floor(w * p)); height = Math.max(1, Math.floor(h * p));
      if (halfOk) { ready = false; for (const t of [colour, still, previous, next]) t.setSize(width, height); }
    },
    setEnabled(value) { enabled = value; if (!value) { const was = sample > 0; stop(); restore(); if (was) renderer.shadowMap.needsUpdate = true; } },
    /** Fewer passes for slower devices; multiples of three. */
    /** Tighter shadows for close views. */
    setMinShadow(value) { if (value !== minShadow) { minShadow = value; renderer.shadowMap.needsUpdate = true; } },
    setLimit(value) { limit = value; slow = 0; },
    get refining() { return sample > 0; }
  };
}
