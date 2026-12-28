// Google Earth-style navigation shared by every view.
//
// 'earth' mode: drag grabs the ground, wheel or pinch zooms toward the pointer,
// right-drag (or Ctrl/Shift-drag) turns and tilts, and flyTo() travels in an arc.
// 'orbit' mode: drag turns around a fixed target; used inside buildings.
// Keeps the parts of the OrbitControls interface the views rely on: target,
// min/maxDistance, maxPolarAngle, enableZoom, update() and the 'change' event.
import { EventDispatcher, MathUtils, Plane, Raycaster, Spherical, Vector2, Vector3 } from 'three';

const UP = new Vector3(0, 1, 0), MIN_POLAR = .02, { clamp, lerp } = MathUtils;
export const wrapAngle = a => Math.atan2(Math.sin(a), Math.cos(a));
/** Compass bearing in degrees of a horizontal direction; -z is north, +x is east. */
export const bearing = (x, z) => (Math.atan2(x, -z) * 180 / Math.PI + 360) % 360;
const smooth = t => t * t * t * (t * (6 * t - 15) + 10);

/** Where a pointer ray meets a level plane. Rays near or above the horizon are
 *  tipped down so that dragging the sky still moves the view a sensible amount. */
export function groundPoint(ray, y, out = new Vector3()) {
  const d = out.copy(ray.direction); d.y = Math.min(d.y, -.07); d.normalize();
  return d.multiplyScalar(Math.max(.01, (ray.origin.y - y) / -d.y)).add(ray.origin);
}

/** Camera path between two poses: zooms out, travels, then zooms in. */
export function flightPath(from, to) {
  const a = new Spherical().setFromVector3(from.position.clone().sub(from.target)), b = new Spherical().setFromVector3(to.position.clone().sub(to.target));
  const travel = from.target.distanceTo(to.target), turn = wrapAngle(b.theta - a.theta), mean = Math.sqrt(a.radius * b.radius);
  const lift = clamp(travel * .75 / Math.max(a.radius, b.radius, 1) - .5, 0, 7), s = new Spherical();
  const duration = clamp(700 + 330 * Math.log2(1 + travel / Math.max(20, mean)) + 160 * Math.abs(Math.log2(b.radius / a.radius)) + 260 * Math.abs(turn), 700, 3400);
  return {
    duration,
    at(t, position, target) {
      const e = smooth(clamp(t, 0, 1)), arc = Math.sin(Math.PI * e) ** 2;
      target.lerpVectors(from.target, to.target, e);
      const phi = lerp(a.phi, b.phi, e);
      s.set(Math.exp(lerp(Math.log(a.radius), Math.log(b.radius), e)) * (1 + lift * arc), Math.max(MIN_POLAR, phi - Math.max(0, phi - .85) * arc * Math.min(1, lift * 1.5)), a.theta + turn * e);
      position.setFromSpherical(s).add(target);
    }
  };
}

export class EarthControls extends EventDispatcher {
  /** ground(x, z) gives the height of sloping land.
   *  surface(raycaster) may return the nearest solid point under the pointer. */
  constructor(camera, element, { surface = null, ground = null, bounds = null, minHeight = 1.7, isActive = () => true } = {}) {
    super();
    Object.assign(this, { camera, element, surface, ground, bounds, minHeight, isActive });
    this.target = new Vector3(); this.minDistance = 4; this.maxDistance = 2000; this.maxPolarAngle = Math.PI * .6;
    this.enableZoom = true; this.enabled = true; this.mode = 'earth'; this.flying = false;
    this._ray = new Raycaster(); this._ndc = new Vector2(); this._pointers = new Map(); this._keys = new Set();
    this._velocity = new Vector3(); this._zoom = 0; this._pivot = new Vector3(); this._anchor = new Vector3(); this._plane = new Plane(UP, 0);
    this._last = { p: new Vector3(Infinity), t: new Vector3() }; this._frame = 0; this._gesture = null; this._tap = { time: 0, x: 0, y: 0 };
    element.style.touchAction = 'none';
    const on = (type, fn, options) => element.addEventListener(type, fn, options);
    on('pointerdown', e => this._down(e)); on('pointermove', e => this._move(e)); on('pointerup', e => this._up(e)); on('pointercancel', e => this._up(e));
    on('lostpointercapture', e => this._up(e)); on('wheel', e => this._wheel(e), { passive: false }); on('contextmenu', e => e.preventDefault());
    on('dblclick', e => { if (this._ok() && !this._touched) this.zoomAt(e.clientX, e.clientY); });
    // Swallow the click that a browser sends after a drag that began on a label.
    on('click', e => { if (this._dragged) { e.stopPropagation(); e.preventDefault(); this._dragged = false; } }, true);
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', e => this._key(e)); window.addEventListener('keyup', e => { this._keys.delete(e.code); });
      window.addEventListener('blur', () => this._keys.clear());
    }
  }
  _ok() { return this.enabled && this.isActive(); }
  get distance() { return this.camera.position.distanceTo(this.target); }
  /** Compass heading in degrees. */
  get heading() { const p = this.camera.position, t = this.target; return bearing(t.x - p.x, t.z - p.z); }
  /** 0 looks straight down, 90 looks at the horizon. */
  get tilt() { const p = this.camera.position, t = this.target; return Math.atan2(Math.hypot(t.x - p.x, t.z - p.z), p.y - t.y) * 180 / Math.PI; }

  // ------------------------------------------------------------ picking
  _cast(x, y) {
    const r = this.element.getBoundingClientRect(); this._ndc.set((x - r.left) / r.width * 2 - 1, -(y - r.top) / r.height * 2 + 1);
    this.camera.updateMatrixWorld(); this._ray.setFromCamera(this._ndc, this.camera); return this._ray;
  }
  _centre() { const r = this.element.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }
  /** Solid or ground point under the pointer, within the reach of the view. */
  pick(x, y, out = new Vector3()) {
    const ray = this._cast(x, y), solid = this.surface?.(ray);
    if (solid && solid.distanceTo(ray.ray.origin) > .5) return out.copy(solid);
    groundPoint(ray.ray, 0, out); if (this.ground) for (let i = 0; i < 3; i++) groundPoint(ray.ray, Math.min(this.ground(out.x, out.z), ray.ray.origin.y - .2), out);
    const reach = Math.max(this.distance * 4, this.camera.position.y * 6, 40), d = out.distanceTo(ray.ray.origin);
    if (d > reach) out.sub(ray.ray.origin).multiplyScalar(reach / d).add(ray.ray.origin);
    return out;
  }
  /** Move the target along the line of sight to whatever is in the middle of the
   *  screen. The picture does not change; the next turn happens around it. */
  recentre() {
    if (this.mode === 'orbit') return;
    const p = this.camera.position, hit = this.pick(...this._centre(), new Vector3()), d = clamp(hit.distanceTo(p), this.minDistance, this.maxDistance);
    this.target.sub(p).normalize().multiplyScalar(d).add(p);
  }

  // ------------------------------------------------------------ moves
  translate(dx, dz) { for (const v of [this.camera.position, this.target]) { v.x += dx; v.z += dz; } }
  rotate(azimuth, polar) {
    const p = this.camera.position, s = new Spherical().setFromVector3(p.clone().sub(this.target));
    s.theta += azimuth; s.phi = clamp(s.phi + polar, MIN_POLAR, this.maxPolarAngle); p.setFromSpherical(s).add(this.target);
  }
  /** Scale the view about a point so that the point stays under the pointer. */
  scaleAbout(point, factor) {
    const p = this.camera.position, d = p.distanceTo(point);
    if (factor < 1) factor = Math.max(factor, Math.min(1, this.minDistance / Math.max(d, .01)));
    else factor = Math.min(factor, Math.max(1, this.maxDistance / Math.max(this.distance, .01)));
    if (this.mode === 'orbit') { const to = clamp(this.distance * factor, this.minDistance, this.maxDistance); p.sub(this.target).setLength(to).add(this.target); return; }
    // Never sink below eye level: slide along the ground instead.
    p.sub(point).multiplyScalar(factor).add(point); this.target.sub(point).multiplyScalar(factor).add(point);
  }
  _constrain() {
    const p = this.camera.position, t = this.target;
    if (this.mode === 'earth') {
      if (this.bounds) {
        const { x, z, radius } = this.bounds, dx = t.x - x, dz = t.z - z, d = Math.hypot(dx, dz);
        if (d > radius) this.translate(dx * (radius / d - 1), dz * (radius / d - 1));
      }
      // At eye level, tilting further looks up instead of going underground.
      const low = this.minHeight + (this.ground?.(p.x, p.z) || 0); if (p.y < low) { const dy = low - p.y; p.y += dy; t.y += dy; }
    }
  }
  /** Point the camera and tell the view if anything moved. */
  update() {
    this._constrain(); this.camera.lookAt(this.target);
    const { p, t } = this._last;
    if (p.distanceToSquared(this.camera.position) + t.distanceToSquared(this.target) < 1e-10) return false;
    p.copy(this.camera.position); t.copy(this.target); this.dispatchEvent({ type: 'change' }); return true;
  }
  /** Halt every movement in progress. */
  stop() { this._velocity.set(0, 0, 0); this._zoom = 0; if (this.flying) { const f = this.flying; this.flying = false; f.done(false); } }
  setMode(mode) { this.stop(); this._pointers.clear(); this._gesture = null; this.mode = mode; }

  // ------------------------------------------------------------ flights
  /** Travel to a pose. Resolves true on arrival, false when interrupted. */
  flyTo(position, target, { duration } = {}) {
    this.stop();
    const to = { position: position.clone(), target: target.clone() }, still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still || duration === 0 || !this.isActive()) { this.camera.position.copy(to.position); this.target.copy(to.target); this.update(); return Promise.resolve(true); }
    const path = flightPath({ position: this.camera.position.clone(), target: this.target.clone() }, to);
    return new Promise(done => { this.flying = { path, to, done, started: performance.now(), duration: duration || path.duration }; this._run(); });
  }
  zoomAt(x, y, factor = .45) {
    const point = this.pick(x, y), p = this.camera.position, k = Math.max(factor, this.minDistance / Math.max(p.distanceTo(point), .01));
    if (this.mode === 'orbit' || k >= 1) return;
    this.flyTo(p.clone().sub(point).multiplyScalar(k).add(point), this.target.clone().sub(point).multiplyScalar(k).add(point), { duration: 650 });
  }
  /** Zoom about the middle of the screen; factor below 1 moves closer. */
  zoomBy(factor) { this.stopFlight(); if (!this.enableZoom) return; this._pivot.copy(this.mode === 'orbit' ? this.target : this.pick(...this._centre())); this._zoom = clamp(this._zoom + Math.log(factor), -2.5, 2.5); this._run(); }
  stopFlight() { if (this.flying) this.stop(); }
  _turnTo(theta, phi, duration = 700) {
    this.stop(); this.recentre();
    const s = new Spherical().setFromVector3(this.camera.position.clone().sub(this.target)); s.theta = theta ?? s.theta; s.phi = phi ?? s.phi;
    return this.flyTo(new Vector3().setFromSpherical(s).add(this.target), this.target, { duration });
  }
  northUp() { return this._turnTo(0); }
  topDown() { return this._turnTo(undefined, MIN_POLAR); }
  oblique() { return this._turnTo(undefined, 1.05); }

  // ------------------------------------------------------------ frame loop
  _run() { if (!this._frame) { this._time = performance.now(); this._frame = requestAnimationFrame(now => this._step(now)); } }
  _step(now) {
    this._frame = 0; if (!this._ok()) { this.stop(); this._keys.clear(); return; }
    const dt = clamp((now - this._time) / 1000, .001, .1); this._time = now; let more = false;
    if (this.flying) {
      const f = this.flying, t = (now - f.started) / f.duration;
      f.path.at(t, this.camera.position, this.target);
      if (t >= 1) { this.flying = false; this.camera.position.copy(f.to.position); this.target.copy(f.to.target); this.update(); f.done(true); } else more = true;
    } else {
      if (this._keys.size) { this._fly(dt); more = true; }
      if (Math.abs(this._zoom) > .002) { const part = this._zoom * (1 - Math.exp(-dt * 13)); this._zoom -= part; this.scaleAbout(this._pivot, Math.exp(part)); more = true; } else this._zoom = 0;
      if (!this._pointers.size && this._velocity.lengthSq() > this.camera.position.y * this.camera.position.y * 1e-4) { this.translate(this._velocity.x * dt, this._velocity.z * dt); this._velocity.multiplyScalar(Math.exp(-dt * 3.6)); more = true; }
    }
    this.update(); if (more) this._frame ||= requestAnimationFrame(t => this._step(t));
  }

  // ------------------------------------------------------------ pointer
  _down(e) {
    if (!this._ok()) return; this._touched = e.pointerType === 'touch'; this._dragged = false; this.stop(); this.dispatchEvent({ type: 'start' });
    this._pointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (this._pointers.size > 2) return;
    this._begin(e);
  }
  _begin(e) {
    const list = [...this._pointers.values()];
    if (list.length === 2) {
      const [a, b] = list, x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
      this._gesture = { kind: 'pair', mode: null, x, y, startY: y, d: Math.hypot(a.x - b.x, a.y - b.y), startD: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x), turned: 0 };
      this._grab(x, y); this._dragged = true; this.recentre(); return;
    }
    const turn = this.mode === 'orbit' ? e.button === 0 && !e.shiftKey : e.button === 1 || e.button === 2 || e.ctrlKey || e.metaKey || e.shiftKey, { x, y } = list[0];
    this._gesture = { kind: turn ? 'turn' : 'pan', x, y, sx: x, sy: y, moved: false };
    if (!turn) this._grab(x, y);
  }
  /** Hold the ground point under the pointer. */
  _grab(x, y) { this.pick(x, y, this._anchor); const eye = this.camera.position.y; this._level = this.mode === 'orbit' ? this.target.y - .001 : clamp(this._anchor.y, 0, eye * .5); groundPoint(this._cast(x, y).ray, this._level, this._anchor); this._stamp = performance.now(); this._velocity.set(0, 0, 0); }
  _pan(x, y) {
    const now = performance.now(), at = groundPoint(this._cast(x, y).ray, this._level), dx = this._anchor.x - at.x, dz = this._anchor.z - at.z, dt = Math.max(.004, (now - this._stamp) / 1000);
    this.translate(dx, dz); this._stamp = now; const k = Math.min(1, dt * 18); this._velocity.lerp(at.set(dx / dt, 0, dz / dt), k);
  }
  _move(e) {
    const held = this._pointers.get(e.pointerId); if (!held || !this._gesture) return;
    if (e.pointerType === 'mouse' && !e.buttons) { this._up(e); return; }
    if (!this._ok()) { this._pointers.clear(); this._gesture = null; return; }
    const ox = held.x, oy = held.y; held.x = e.clientX; held.y = e.clientY; const g = this._gesture, turnScale = 2 * Math.PI / Math.max(1, this.element.clientHeight);
    if (g.kind === 'pair') { this._pair(g, turnScale); this.update(); return; }
    if (!g.moved) {
      if (Math.hypot(held.x - g.sx, held.y - g.sy) < 4) return;
      g.moved = this._dragged = true; try { this.element.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
      this.element.classList.add('is-dragging'); if (g.kind === 'turn') this.recentre();
    }
    if (g.kind === 'turn') this.rotate(-(held.x - ox) * turnScale * .8, -(held.y - oy) * turnScale * .6); else this._pan(held.x, held.y);
    this.update();
  }
  /** Two fingers: pinch zooms, twist turns, moving both up or down tilts. */
  _pair(g, turnScale) {
    const [a, b] = [...this._pointers.values()]; if (!b) return;
    const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, d = Math.max(8, Math.hypot(a.x - b.x, a.y - b.y)), angle = Math.atan2(b.y - a.y, b.x - a.x), twist = wrapAngle(angle - g.a), dy = y - g.y;
    g.turned += twist;
    if (!g.mode) {
      if (Math.abs(d - g.startD) > 14 || Math.abs(g.turned) > .16) g.mode = 'zoom';
      else if (Math.abs(y - g.startY) > 16) g.mode = 'tilt';
      if (g.mode) this._grab(x, y);
    } else if (g.mode === 'tilt') this.rotate(0, -dy * turnScale * .6);
    else if (this.mode === 'orbit') { if (this.enableZoom) this.scaleAbout(this.target, g.d / d); this.rotate(twist, 0); }
    else {
      const point = this._anchor.clone(); if (this.enableZoom) this.scaleAbout(point, g.d / d);
      for (const v of [this.camera.position, this.target]) v.sub(point).applyAxisAngle(UP, twist).add(point);
      this.camera.lookAt(this.target); this._pan(x, y); this._velocity.set(0, 0, 0);
    }
    Object.assign(g, { x, y, d, a: angle });
  }
  _up(e) {
    if (!this._pointers.delete(e.pointerId)) return; const g = this._gesture; this.element.classList.remove('is-dragging'); setTimeout(() => { if (!this._pointers.size) this._dragged = false; }, 0);
    if (this._pointers.size === 1) { const [p] = this._pointers.values(); this._gesture = { kind: this.mode === 'orbit' ? 'turn' : 'pan', x: p.x, y: p.y, sx: p.x, sy: p.y, moved: true }; if (this.mode !== 'orbit') this._grab(p.x, p.y); return; }
    this._gesture = null; if (!g || !this._ok()) return;
    if (g.kind === 'pan' && g.moved && performance.now() - this._stamp < 70) { const top = this.distance * 2.5; this._velocity.clampLength(0, top); this._run(); } else this._velocity.set(0, 0, 0);
    if (e.type === 'pointerup' && this._touched && g.kind !== 'pair' && !g.moved) {
      const now = performance.now(), t = this._tap; if (now - t.time < 320 && Math.hypot(e.clientX - t.x, e.clientY - t.y) < 32) { t.time = 0; this.zoomAt(e.clientX, e.clientY); } else Object.assign(t, { time: now, x: e.clientX, y: e.clientY });
    }
  }
  _wheel(e) {
    if (!this._ok()) return; e.preventDefault(); if (!this.enableZoom) return; this.stopFlight(); this.dispatchEvent({ type: 'start' });
    const now = performance.now(), fresh = now - (this._wheelTime || 0) > 220 || Math.hypot(e.clientX - this._wx, e.clientY - this._wy) > 12; this._wheelTime = now;
    if (fresh) { this._wx = e.clientX; this._wy = e.clientY; if (this.mode === 'orbit') this._pivot.copy(this.target); else this.pick(e.clientX, e.clientY, this._pivot); }
    const pixels = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1);
    this._zoom = clamp(this._zoom + clamp(pixels, -240, 240) * (e.ctrlKey ? .009 : .0018), -2.2, 2.2); this._run();
  }

  // ------------------------------------------------------------ keyboard
  _key(e) {
    if (!this._ok() || e.altKey || e.ctrlKey || e.metaKey || e.target?.closest?.('input,select,textarea,[role=tablist],[contenteditable],[role=listbox]')) return;
    const c = e.code; if (/^(Arrow|Key[WASDQENUR]$|Page|Home)/.test(c)) this.dispatchEvent({ type: 'start' });
    if (/^(Arrow(Up|Down|Left|Right)|Key[WASDQE])$/.test(c)) { e.preventDefault(); if (!this._keys.size) { this.stop(); this.recentre(); } this._shift = e.shiftKey; this._keys.add(c); this._run(); return; }
    this._shift = e.shiftKey; if (e.repeat && !['+', '=', '-', '_'].includes(e.key)) return;
    if (e.key === '+' || e.key === '=' || c === 'PageUp') { e.preventDefault(); this.zoomBy(.75); } else if (e.key === '-' || e.key === '_' || c === 'PageDown') { e.preventDefault(); this.zoomBy(1.34); }
    else if (this.mode === 'earth') { if (c === 'KeyN') this.northUp(); else if (c === 'KeyU') this.topDown(); else if (c === 'KeyR' || c === 'Home') this.dispatchEvent({ type: 'home' }); }
  }
  _fly(dt) {
    const k = this._keys, has = (...a) => a.some(c => k.has(c)) ? 1 : 0, x = has('ArrowRight', 'KeyD') - has('ArrowLeft', 'KeyA'), y = has('ArrowUp', 'KeyW') - has('ArrowDown', 'KeyS'), q = has('KeyE') - has('KeyQ');
    if (q) this.rotate(q * dt * -1.1, 0);
    if (this._shift || this.mode === 'orbit') { this.rotate(-x * dt * 1.2, -y * dt * .8); return; }
    const p = this.camera.position, speed = clamp(p.y * .9 + 5, 6, 900) * dt, h = this.heading * Math.PI / 180, sin = Math.sin(h), cos = Math.cos(h);
    this.translate((sin * y + cos * x) * speed, (-cos * y + sin * x) * speed);
  }
}
