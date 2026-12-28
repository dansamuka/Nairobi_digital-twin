// Navigation maths and search, checked without a browser.
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { EarthControls, bearing, flightPath } from '../src/earth-controls.js';
import { niceLength, formatPosition } from '../src/earth-hud.js';
import { matchPlaces } from '../src/search.js';
import { createProjection } from '../src/geo.js';

globalThis.requestAnimationFrame = () => 1;
const W = 1200, H = 700, element = { style: {}, clientHeight: H, clientWidth: W, classList: { add() {}, remove() {} }, addEventListener() {}, setPointerCapture() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: W, height: H }) };
function make(eye, target, options) {
  const camera = new PerspectiveCamera(49, W / H, .5, 9000), c = new EarthControls(camera, element, options);
  camera.position.set(...eye); c.target.set(...target); c.update(); camera.updateMatrixWorld(); return c;
}
const event = (x, y, more) => ({ pointerId: 1, pointerType: 'mouse', button: 0, buttons: 1, clientX: x, clientY: y, type: 'pointermove', ...more });
const near = (a, b, tolerance, message) => assert(a.distanceTo(b) <= tolerance, `${message}: ${a.distanceTo(b).toFixed(3)} m`);
const screen = (c, p) => { c.camera.updateMatrixWorld(); const v = p.clone().project(c.camera); return [(v.x + 1) * W / 2, (1 - v.y) * H / 2]; };

// Dragging keeps the grabbed ground point under the pointer.
{ const c = make([0, 200, 240], [0, 0, 0]), held = c.pick(400, 450), up = c.camera.position.y;
  c._down(event(400, 450)); for (let i = 1; i <= 12; i++) c._move(event(400 + i * 22, 450 - i * 9)); c._up(event(664, 342, { type: 'pointerup' }));
  const [x, y] = screen(c, held); assert(Math.hypot(x - 664, y - 342) < 1.5, `Ground slipped to ${x}, ${y}`); assert.equal(c.camera.position.y, up, 'Panning changed height'); }
// Zooming keeps the point under the pointer still and does not turn the view.
{ const c = make([80, 150, 260], [0, 0, 20]), p = c.pick(900, 480), heading = c.heading, tilt = c.tilt; c.scaleAbout(p, .5); c.update();
  const [x, y] = screen(c, p); assert(Math.hypot(x - 900, y - 480) < 1, 'Zoom drifted'); assert(Math.abs(c.heading - heading) + Math.abs(c.tilt - tilt) < 1e-6); }
// Limits: never underground, never closer or farther than allowed, always inside the map.
{ const c = make([0, 40, 60], [0, 0, 0], { bounds: { x: 0, z: 0, radius: 300 } }); for (let i = 0; i < 60; i++) { c.scaleAbout(c.pick(600, 400), .7); c.update(); } assert(c.camera.position.y > 1.69);
  for (let i = 0; i < 60; i++) { c.scaleAbout(c.pick(600, 400), 1.5); c.update(); } assert(c.distance <= c.maxDistance * 1.001);
  c.translate(5000, 0); c.update(); assert(Math.hypot(c.target.x, c.target.z) <= 300.01); }
// Tilting at eye level looks up at buildings.
{ const c = make([0, 2, 30], [0, 0, 0]); c.rotate(0, 1); c.update(); assert(c.camera.position.y > 1.69 && c.tilt > 90, 'Cannot look up'); }
// Turning around the middle of the screen leaves the picture unchanged at first.
{ const c = make([0, 90, 200], [0, 60, 100]), before = c.camera.quaternion.clone(); c.recentre(); c.camera.lookAt(c.target); assert(before.angleTo(c.camera.quaternion) < 1e-6); assert(Math.abs(c.target.y) < .01, 'Pivot is not on the ground'); }
// Flights start and end exactly, stay above ground, and rise on long trips.
{ const from = { position: new Vector3(0, 60, 80), target: new Vector3(0, 5, 0) }, to = { position: new Vector3(900, 40, 700), target: new Vector3(850, 10, 640) }, path = flightPath(from, to), p = new Vector3(), t = new Vector3();
  path.at(0, p, t); near(p, from.position, 1e-6, 'Flight start'); path.at(1, p, t); near(p, to.position, 1e-6, 'Flight end'); let top = 0; for (let i = 0; i <= 50; i++) { path.at(i / 50, p, t); assert(p.y > 1.7); top = Math.max(top, p.y); } assert(top > 200); assert(path.duration >= 700 && path.duration <= 3400); }
assert.equal(bearing(0, -1), 0); assert.equal(bearing(1, 0), 90); assert.equal(bearing(0, 1), 180);
assert.deepEqual([0.9, 7, 35, 260, 1900].map(niceLength), [0.5, 5, 20, 200, 1000]);
{ const j = createProjection({ lat: -1.2797, lon: 36.8165 }), p = j.project(36.82, -1.283), q = j.unproject(p.x, p.z); assert(Math.abs(q.lat + 1.283) < 1e-8 && Math.abs(q.lon - 36.82) < 1e-8); assert.equal(formatPosition({ lat: -1.283, lon: 36.82 }), '1.28300° S  36.82000° E'); }
const places = [{ name: 'Mahatma Gandhi Wing' }, { name: 'Taifa Hall' }, { name: 'Times Tower' }, { name: 'UoN Towers' }, { name: 'Jomo Kenyatta Memorial Library', short: 'JKML' }];
assert.equal(matchPlaces(places, 'tower')[0].name, 'UoN Towers'); assert.equal(matchPlaces(places, 'jkml')[0].name, 'Jomo Kenyatta Memorial Library'); assert.equal(matchPlaces(places, 'gandhi wing').length, 1); assert.equal(matchPlaces(places, '  ').length, 0);
console.log('OK: ground drag, zoom to pointer, limits, look-up, pivot, flights, scale bar, coordinates and search');
