// A Sunday service at Mamlaka Hill Chapel Ruaka: congregation, worship team, band,
// ushers and people coming and going. Everyone is an invented, generic figure;
// numbers, faces and positions are illustrative and no real person is depicted.
// Limbs move in the vertex shader, so only walking figures are updated each frame.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { seededRandom } from './realism.js';
import { rects, toLocal, toWorld, hallLayout } from './mhc-data.js';
import { TERRACE, height, levelAt, riserAt } from './mhc-terrain.js';
import { seatPlan } from './mhc-entrance.js';
import { STAGE, STRIPS, BAND } from './mhc-stage.js';

const SKIN = 0, TOP = 1, BOTTOM = 2, HAIR = 3, BLACK = 4, WOOD = 5, WHITE = 6, METAL = 7, LANYARD = 8, LIP = 9;
const BODY = 0, ARM_L = 1, ARM_R = 2, LEG_L = 3, LEG_R = 4;
const mode = { worship: 0, walk: 1, drums: 2, clap: 3, play: 4, still: 5, sit: 6 };

// --------------------------------------------------------------- figures
// Figures stand at the origin facing +Z, about 1.72 m tall, arms by their sides.
function part(g, material, limb = BODY, low = 0) {
  const q = g.index ? g.toNonIndexed() : g, n = q.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([material, limb, low], i * 3);
  q.setAttribute('aPart', new THREE.BufferAttribute(a, 3)); q.deleteAttribute('uv'); return q;
}
const lathe = (points, sides, flat = .66) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), sides).scale(1.1, 1, flat);
const limbTube = (x, y0, y1, r0, r1, sides, z = 0) => new THREE.CylinderGeometry(r1, r0, y1 - y0, sides, 1, true).translate(x, (y0 + y1) / 2, z);
/** detail 0 for the crowd, 1 for people seen close up. */
function figure({ dress = false, long = false, sleeves = true, detail = 0, usher = false, extras = [] } = {}) {
  const d = detail, n = d ? 12 : 7, out = [];
  out.push(part(lathe([[.150, .84], [.150, .95], [.132, 1.05], [.165, 1.27], [.172, 1.36], [.130, 1.44], [.052, 1.47]], n), TOP));
  out.push(part(new THREE.CylinderGeometry(.046, .055, .12, d ? 8 : 5, 1, true).translate(0, 1.5, .004), SKIN), part(new THREE.SphereGeometry(.102, d ? 14 : 7, d ? 10 : 5).scale(.88, 1.2, 1).translate(0, 1.62, .012), SKIN));
  if (d) { // simple, generic features
    for (const s of [-1, 1]) out.push(part(new THREE.SphereGeometry(.0145, 7, 5).scale(1.15, .72, .5).translate(s * .034, 1.632, .106), WHITE), part(new THREE.SphereGeometry(.0078, 6, 4).translate(s * .034, 1.632, .1115), BLACK), part(new THREE.BoxGeometry(.032, .006, .008).rotateZ(-s * .1).translate(s * .034, 1.657, .106), HAIR), part(new THREE.SphereGeometry(.016, 5, 4).translate(s * .092, 1.62, 0), SKIN));
    out.push(part(new THREE.SphereGeometry(.016, 6, 5).scale(1, 1.25, 1).translate(0, 1.605, .114), SKIN), part(new THREE.SphereGeometry(.022, 7, 4).scale(1.1, .3, .4).translate(0, 1.567, .103), LIP));
  }
  // Hair: a cap set back from the face, with length for some figures.
  out.push(part(new THREE.SphereGeometry(long ? .124 : .112, d ? 12 : 7, d ? 7 : 4, 0, 6.2832, 0, 1.75).rotateX(-.42).scale(.95, 1.12, 1.02).translate(0, 1.635, -.008), HAIR)); if (long) out.push(part(new THREE.SphereGeometry(.105, d ? 10 : 6, d ? 6 : 4).scale(.95, 1.75, .5).translate(0, 1.50, -.075), HAIR));
  for (const [limb, s] of [[ARM_L, -1], [ARM_R, 1]]) {
    const x = s * .205, m = usher ? WHITE : TOP; out.push(part(limbTube(x, 1.13, 1.42, .042, .056, d ? 8 : 5), m, limb), part(limbTube(x, .87, 1.145, .032, .041, d ? 8 : 5), sleeves || usher ? m : SKIN, limb, 1), part(new THREE.SphereGeometry(.042, d ? 7 : 4, d ? 5 : 3).scale(.75, 1.25, .9).translate(x, .83, .005), SKIN, limb, 1)); if (d) out.push(part(new THREE.SphereGeometry(.053, 8, 6).translate(x * .97, 1.395, 0), m, limb));
  }
  for (const [limb, s] of [[LEG_L, -1], [LEG_R, 1]]) { const x = s * .082; if (!dress) out.push(part(limbTube(x, .47, .89, .062, .085, d ? 8 : 5), BOTTOM, limb)); out.push(part(limbTube(x, d ? .06 : 0, .48, .044, .060, d ? 8 : 5), dress ? SKIN : BOTTOM, limb, 1)); if (d) out.push(part(new THREE.BoxGeometry(.085, .07, .24).translate(x, .035, .045), BLACK, limb, 1)); }
  out.push(part(dress ? lathe([[.235, .36], [.215, .55], [.170, .82], [.140, .99]], n, .8) : lathe([[.10, .78], [.160, .84], [.150, .97]], n), BOTTOM));
  if (usher) { for (const s of [-1, 1]) out.push(part(new THREE.BoxGeometry(.018, .34, .008).rotateZ(s * .16).translate(s * .045, 1.29, .125), LANYARD)); out.push(part(new THREE.BoxGeometry(.075, .10, .01).translate(0, 1.09, .118), LANYARD)); }
  return mergeGeometries([...out, ...extras]);
}
const microphone = () => [part(new THREE.CylinderGeometry(.017, .013, .16, 7).translate(.205, .79, .045), BLACK, ARM_R, 1), part(new THREE.SphereGeometry(.027, 8, 6).translate(.205, .70, .045), METAL, ARM_R, 1)];
function guitar(bass) {
  const body = new THREE.CylinderGeometry(.155, .155, .05, 16).rotateX(Math.PI / 2).scale(1.18, .92, 1), waist = new THREE.CylinderGeometry(.115, .115, .052, 14).rotateX(Math.PI / 2).translate(-.17, 0, 0), len = bass ? .72 : .58;
  const neck = new THREE.BoxGeometry(len, .045, .025).translate(-.17 - len / 2, .0, .012), head = new THREE.BoxGeometry(.15, .075, .022).translate(-.23 - len, 0, .005), plate = new THREE.BoxGeometry(.2, .09, .055).translate(-.02, -.02, 0), strap = new THREE.BoxGeometry(.045, .62, .01).rotateZ(-.75).translate(-.05, .27, -.06);
  return [[body, WOOD], [waist, WOOD], [neck, BLACK], [head, WOOD], [plate, WHITE], [strap, BLACK]].map(([g, m]) => part(g.rotateZ(-.28).translate(.09, 1.0, .19), m));
}
const sticks = () => [ARM_L, ARM_R].map((l, i) => part(new THREE.CylinderGeometry(.008, .010, .38, 5).rotateX(1.25).translate((i * 2 - 1) * .205, .80, .18), WOOD, l, 1));

// ------------------------------------------------------------------ shader
const vertexShader = `
attribute vec3 aPart,iTop,iBottom,iSkin,iHair; attribute vec4 iArm,iMove; uniform float t; uniform vec4 hall;
varying vec3 vN,vC,vP,vW; varying vec2 vPrint; varying float vIn,vH;
vec3 turnX(vec3 p,vec3 c,float a){ p-=c; float s=sin(a),k=cos(a); return vec3(p.x,p.y*k+p.z*s,p.z*k-p.y*s)+c; }
vec3 turnZ(vec3 p,vec3 c,float a){ p-=c; float s=sin(a),k=cos(a); return vec3(p.x*k-p.y*s,p.x*s+p.y*k,p.z)+c; }
void main(){
  vec3 p=position,n=normal; float m=iMove.x,ph=iMove.y,amp=iMove.z,limb=aPart.y,low=aPart.z; vec4 arm=iArm; vec4 leg=vec4(0.); float beat=t*7.54,lean=0.,bob=0.,drop=0.,spreadL=.07,spreadR=.07;
  if(m<.5){ lean=.040*amp*sin(beat*.25+ph*.35); bob=.010*amp*abs(sin(beat*.5+ph*.2)); arm.xz+=step(1.2,arm.xz)*.13*amp*sin(vec2(beat*.25+ph,beat*.25+ph+.8)); spreadL+=.10*step(1.2,arm.x); spreadR+=.10*step(1.2,arm.z); }
  else if(m<1.5){ float w=sin(t*amp+ph); leg=vec4(.46*w,.62*max(0.,sin(t*amp+ph-1.9)),-.46*w,.62*max(0.,-sin(t*amp+ph-1.9))); arm+=vec4(-.34*w,.22,.34*w,.22); bob=.018*abs(cos(t*amp+ph)); }
  else if(m<2.5){ leg=vec4(1.42,1.38,1.35,1.25+.10*sin(beat)); drop=.36; arm+=vec4(.10*sin(beat*2.),.42*sin(beat*2.),.12*sin(beat+1.),.40*sin(beat+1.)); lean=.02*sin(beat*.5); }
  else if(m<3.5){ float c=max(0.,sin(beat+ph*.12)); spreadL=-.34+.24*c; spreadR=-.34+.24*c; bob=.012*abs(sin(beat*.5)); lean=.03*sin(beat*.25+ph*.3); }
  else if(m<4.5){ arm+=vec4(.03*sin(beat*.5),.05*sin(beat*.5+ph),.04*sin(beat*2.),.16*sin(beat*2.+ph)); lean=.045*sin(beat*.25+ph); bob=.012*abs(sin(beat*.5)); }
  else if(m<5.5){ lean=.012*sin(t*.8+ph); arm.z+=.10*amp*sin(t*1.3+ph)*step(.6,arm.z); }
  else { leg=vec4(1.45,1.42,1.45,1.42); drop=.42; }
  if(limb>.5){ float left=step(limb,1.5)+step(2.5,limb)*step(limb,3.5),s=1.-2.*left; bool isArm=limb<2.5; vec2 a=isArm?mix(arm.zw,arm.xy,left):mix(leg.zw,leg.xy,left);
    vec3 joint=isArm?vec3(s*.205,1.14,0.):vec3(s*.082,.475,0.),root=isArm?vec3(s*.188,1.40,0.):vec3(s*.082,.88,0.); float bend=isArm?a.y:-a.y,out_=isArm?s*mix(spreadR,spreadL,left):0.;
    if(low>.5){ p=turnX(p,joint,bend); n=turnX(n,vec3(0.),bend); } p=turnX(p,root,a.x); n=turnX(n,vec3(0.),a.x); p=turnZ(p,root,out_); n=turnZ(n,vec3(0.),out_); }
  p.y+=bob*step(.3,p.y)-drop; p.x+=lean*p.y; vH=p.y; vPrint=position.xy+vec2(position.z*.6,0.);
  float k=aPart.x; vC=k<.5?iSkin:k<1.5?iTop:k<2.5?iBottom:k<3.5?iHair:k<4.5?vec3(.012,.012,.014):k<5.5?vec3(.30,.08,.025):k<6.5?vec3(.80,.79,.76):k<7.5?vec3(.45,.46,.48):k<8.5?vec3(.10,.22,.62):iSkin*vec3(.95,.5,.5);
  vP=vec3(k,iMove.w,ph); vec4 w=modelMatrix*instanceMatrix*vec4(p,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*n);
  vec2 l=vec2((w.x-hall.x)*hall.z+(w.z-hall.y)*hall.w,-(w.x-hall.x)*hall.w+(w.z-hall.y)*hall.z); vIn=smoothstep(25.6,24.8,abs(l.x))*smoothstep(17.9,17.0,l.y)*smoothstep(-14.9,-14.3,l.y);
  gl_Position=projectionMatrix*viewMatrix*w; }`;
const fragmentShader = `
uniform vec3 sunDir,sunColor,sky,floorGlow; uniform vec4 stageLight; uniform float t; varying vec3 vN,vC,vP,vW; varying vec2 vPrint; varying float vIn,vH;
void main(){ vec3 n=normalize(vN),c=vC; if(!gl_FrontFacing)n=-n;
  // Printed cloth: stripes, spots or checks on some garments.
  if(vP.x>.5&&vP.x<2.5&&vP.y>.5){ vec2 q=vPrint*(vP.y<1.5?vec2(0.,30.):vP.y<2.5?vec2(26.):vec2(17.)); float a=vP.y<1.5?step(.5,fract(q.y)):vP.y<2.5?step(length(fract(q+vec2(step(1.,mod(q.y,2.))*.5,0.))-.5),.27):step(.5,fract(q.x))*.6+step(.5,fract(q.y))*.4; c=mix(c,vP.y>2.5?c.zxy*.8+.05:vec3(.70,.66,.58),a*.55); }
  vec3 outdoor=c*(sunColor*max(0.,dot(n,sunDir))*.318+mix(floorGlow,sky,n.y*.5+.5)*.36);
  float up=n.y*.5+.5; vec3 indoor=c*(.46+.62*up)*mix(.80,1.,smoothstep(0.,.45,vH)); vec3 toStage=vec3(stageLight.x-vW.x,3.6+stageLight.y-vW.y,stageLight.z-vW.z); float d=length(toStage),near=smoothstep(26.,4.,d);
  indoor+=c*max(0.,dot(n,toStage/d))*near*mix(vec3(.55,.42,.95),vec3(.95,.62,.45),.5+.5*sin(t*.45))*.42;
  gl_FragColor=vec4(mix(outdoor,indoor,vIn),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// ------------------------------------------------------------------- casting
const skins = [0x6a4330, 0x7a4e37, 0x8a5a40, 0x9a6a4c, 0x5c3a2a, 0xa87755], hairs = [0x1a1513, 0x221b18, 0x1a1513, 0x1e1815, 0x1a1513, 0x241c19, 0x1a1513, 0x201a17, 0x1a1513, 0x2b1f1a, 0x4a261e, 0x6b2430, 0x7d5836];
const cloth = [0xe9e6df, 0xf2efe9, 0x24418a, 0x1d1f26, 0xb3202c, 0x2c6e54, 0xd9952b, 0x7d8fa6, 0x6f2a55, 0xd8603a, 0x8fb4d9, 0x3b3f47, 0xe3b8c3, 0x31506b, 0x9a7b4f, 0x1f7a7f], darks = [0x15171c, 0x1f2942, 0x2f3a55, 0x3a3330, 0x51473b, 0x23252b, 0x6b7076, 0xc9bfa9];
const team = [0xd9571f, 0x5a3426, 0xc4491b, 0x6e4a33, 0xe07a2c, 0x7a5a3e, 0xb8892f, 0x8a7a5c];
const wide = (list, random) => list[Math.floor(random() * list.length)];

/** One instanced mesh for each kind of figure. */
class Cast {
  constructor(group, material, options, name) { Object.assign(this, { group, material, options, name, people: [] }); }
  add(p) { this.people.push(p); return p; }
  build() {
    const n = this.people.length; if (!n) return null; const g = figure(this.options), c = new THREE.Color(), o = new THREE.Object3D(), mesh = this.mesh = new THREE.InstancedMesh(g, this.material, n), col = { iTop: 'top', iBottom: 'bottom', iSkin: 'skin', iHair: 'hair' };
    for (const [key, from] of Object.entries(col)) { const a = new Float32Array(n * 3); this.people.forEach((p, i) => { c.set(p[from]); a.set([c.r, c.g, c.b], i * 3); }); g.setAttribute(key, new THREE.InstancedBufferAttribute(a, 3)); }
    for (const [key, from] of [['iArm', 'arm'], ['iMove', 'move']]) { const a = new Float32Array(n * 4); this.people.forEach((p, i) => a.set(p[from], i * 4)); g.setAttribute(key, new THREE.InstancedBufferAttribute(a, 4)); }
    this.people.forEach((p, i) => { o.position.set(p.x, p.y, p.z); o.rotation.set(0, p.angle, 0); o.scale.setScalar(p.k || 1); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); });
    mesh.name = this.name; mesh.frustumCulled = false; this.group.add(mesh); return mesh;
  }
}

/** Floor level under a walking figure, eased between steps so feet do not jump. */
export function floorLevel(x, z) {
  const a = toLocal(rects.auditorium, { x, z }), p = toLocal(rects.portico, { x, z }), inside = TERRACE + hallLayout.floor + .005; if (Math.abs(a.x) < 25.3 && a.z > -14.4 && a.z < 17.5) return inside;
  const { width, top, risers } = hallLayout.stairs; if (Math.abs(p.x) < width / 2 + .2 && p.z > -.3 && p.z < riserAt(1) + 2) { let y = 0; for (const d of [-.24, -.08, .08, .24]) { const v = p.z + d; let k = 0; if (v < top) k = risers; else while (k < risers && v < riserAt(k + 1)) k++; y += TERRACE + levelAt(k) + .005; } return y / 4; }
  return Math.max(height(x, z), 0) + .16;
}
/** Closed walking loops: up the stairs, through both entrances, and back out. */
export function walkingLoops() {
  const p = rects.portico, a = rects.auditorium, axis = toLocal(a, p).x, P = (x, z) => toWorld(p, x, z), A = (x, z) => toWorld(a, axis + x, z), lane = .5;
  const enter = s => [P(s * 15, 21.6), P(s * 5.6, 21.2), P(s * 2.9, 19.6), P(s * 2.7, 6), P(s * 1.5, 2.9), P(s * lane, .9), P(s * lane, -.6), A(s * lane, 15.4), A(s * lane, 13.6)];
  // Right-hand lane in, left-hand lane out; each loop turns at the far end of an aisle.
  const right = [...enter(1), A(lane, 12.6), A(3, 12.55), A(9.0, 12.5), A(16, 12.45), A(24.3, 12.4), A(24.9, 11.6), A(24.3, 11.75), A(16, 11.8), A(9, 11.85), A(-.3, 11.9), A(-lane, 12.5), ...enter(-1).reverse(), P(-15, 23), P(0, 23.6), P(15, 23)];
  const centre = [...enter(1), A(lane, 12), A(lane, 4), A(lane, -4.4), A(0, -4.9), A(-lane, -4.4), A(-lane, 4), A(-lane, 12), ...enter(-1).reverse(), P(-15, 23), P(0, 23.6), P(15, 23)];
  const hallway = [A(-23, 15.0), A(-8, 15.0), A(8, 15.0), A(24.6, 15.0), A(25, 15.7), A(24.6, 16.4), A(8, 16.4), A(-8, 16.4), A(-23, 16.4), A(-23.5, 15.7)];
  return { right, centre, hallway };
}
class Loop {
  constructor(points) { this.points = [...points, points[0]]; this.cum = [0]; for (let i = 1; i < this.points.length; i++) this.cum.push(this.cum[i - 1] + Math.hypot(this.points[i].x - this.points[i - 1].x, this.points[i].z - this.points[i - 1].z)); this.length = this.cum.at(-1); }
  at(s) { s = ((s % this.length) + this.length) % this.length; let i = 1; while (this.cum[i] < s) i++; const a = this.points[i - 1], b = this.points[i], k = (s - this.cum[i - 1]) / (this.cum[i] - this.cum[i - 1] || 1); return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k }; }
}

/** `at` places the service away from the origin; the light in the hall follows it. */
export function createService({ few = false, at: place = { x: 0, z: 0 } } = {}) {
  const group = new THREE.Group(), random = seededRandom(2016), r = rects.auditorium, p = rects.portico, axis = toLocal(r, p).x, q = { ...toWorld(r, axis, 0), ex: r.ez, ez: -r.ex, angle: Math.atan2(r.ex, r.ez) }; group.name = 'service'; group.position.set(place.x, 0, place.z);
  const FLOOR = TERRACE + hallLayout.floor, stage = toWorld(q, 9, 0), uniforms = { t: { value: 0 }, hall: { value: new THREE.Vector4(r.x + place.x, r.z + place.z, r.ex, r.ez) }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunColor: { value: new THREE.Color(3, 3, 3) }, sky: { value: new THREE.Color(1, 1, 1) }, floorGlow: { value: new THREE.Color(.5, .42, .3) }, stageLight: { value: new THREE.Vector4(stage.x + place.x, FLOOR, stage.z + place.z, 0) } };
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, side: THREE.DoubleSide }), crowd = new THREE.Group(), cast = new THREE.Group(); group.add(crowd, cast);
  const looks = (extra = {}) => ({ skin: wide(skins, random), hair: wide(hairs, random), top: wide(cloth, random), bottom: wide(darks, random), arm: [.05, .25, .05, .25], k: .93 + random() * .12, ...extra }), print = () => random() < .74 ? 0 : 1 + Math.floor(random() * 3);
  const facing = (fx, fz) => Math.atan2(q.ex * fx - q.ez * fz, q.ez * fx + q.ex * fz);

  // Congregation: standing at their seats, some with hands raised, some clapping.
  const kinds = [new Cast(crowd, material, {}, 'congregation'), new Cast(crowd, material, { sleeves: false }, 'congregation'), new Cast(crowd, material, { dress: true, long: true, sleeves: false }, 'congregation'), new Cast(crowd, material, { long: true }, 'congregation')];
  for (const s of seatPlan(q, r, r.D / 2 - 8.6)) {
    const chance = random(); if (chance > (few ? .46 : .80)) continue; const fx = -Math.cos(s.angle), fz = Math.sin(s.angle), kind = kinds[Math.floor(random() * 4)], m = random(), look = looks(), pattern = print(); if (kind.options.dress && random() < .7) look.bottom = look.top;
    const both = m < .11, one = m < .27, clap = m < .58, arm = both ? [2.35 + random() * .4, .25, 2.35 + random() * .4, .25] : one ? (random() < .5 ? [2.5, .2, .5, 1.75] : [.5, 1.75, 2.5, .2]) : clap ? [.75, 1.25, .75, 1.25] : m < .8 ? [.42, 1.5, .42, 1.5] : [.05, .2, .05, .2];
    kind.add({ ...look, x: s.x + fx * .42, z: s.z + fz * .42, y: FLOOR, angle: Math.atan2(fx, fz) + (random() - .5) * .16, arm, move: [!one && clap ? mode.clap : mode.worship, random() * 6.28, .6 + random() * .8, pattern] });
  }
  // Worship team in brown, orange and ochre; the band behind them.
  const top = TERRACE + STAGE.top + .005, onStage = (kind, x, z, turn, extra) => kind.add({ ...looks(), ...toWorld(q, x, z), y: top, angle: facing(-Math.cos(turn), -Math.sin(turn)), ...extra });
  const singerA = new Cast(cast, material, { detail: 1, extras: microphone() }, 'worship team'), singerB = new Cast(cast, material, { detail: 1, dress: true, long: true, sleeves: false, extras: microphone() }, 'worship team'), singerC = new Cast(cast, material, { detail: 1, long: true, extras: microphone() }, 'worship team');
  const hold = [.62, 2.12], line = [[8.5, -6.1, singerC], [8.0, -4.6, singerB], [7.7, -3.1, singerB], [6.9, -.2, singerB], [7.8, 1.5, singerC], [8.0, 5.0, singerA], [8.5, 6.4, singerA], [8.3, -1.7, singerC]];
  line.forEach(([x, z, kind], i) => onStage(kind, x, z, z * .05, { top: team[i % team.length], bottom: kind === singerB ? [0xd9571f, 0xc4491b, 0x5a3426][i % 3] : [0x2a211d, 0xcfc3a8][i % 2], arm: i === 3 ? [2.45, .3, ...hold] : i % 3 === 1 ? [1.9, .7, ...hold] : [.35, .9, ...hold], move: [mode.worship, i * .4, i === 3 ? 1.5 : 1.15, i === 3 ? 2 : 0] }));
  const drummer = new Cast(cast, material, { detail: 1, extras: sticks() }, 'band'), keys = new Cast(cast, material, { detail: 1 }, 'band'), lead = new Cast(cast, material, { detail: 1, extras: guitar(false) }, 'band'), bass = new Cast(cast, material, { detail: 1, extras: guitar(true) }, 'band');
  onStage(drummer, BAND.drums[0] + .42, BAND.drums[1], 0, { top: 0x2b2522, bottom: 0x16181d, arm: [.55, .85, .6, .85], move: [mode.drums, 0, 1, 0] }); onStage(keys, BAND.keys[0], BAND.keys[1], 0, { top: 0xb8892f, bottom: 0x1b1d22, arm: [.45, 1.0, .45, 1.0], move: [mode.play, 1, 1, 0] });
  onStage(lead, BAND.guitar[0], BAND.guitar[1], -.12, { top: 0x7a5a3e, bottom: 0x2a3350, arm: [.75, 1.1, .32, 1.15], move: [mode.play, 2, 1, 0] }); onStage(bass, BAND.bass[0], BAND.bass[1], .12, { top: 0xd9571f, bottom: 0x15171c, arm: [.75, 1.0, .32, 1.15], move: [mode.play, 3.4, 1, 0] });

  // Ushers in white shirts, waistcoats and lanyards at every doorway and aisle.
  const usherA = new Cast(cast, material, { detail: 1, usher: true }, 'ushers'), usherB = new Cast(cast, material, { detail: 1, usher: true, dress: true, long: true }, 'ushers'), vests = [0x6b4a7d, 0x2f3340, 0x2b6cb0, 0xb0232f, 0xd8a21f, 0x7a4b34];
  const post = (frame, x, z, tx, tz, i, welcome = true) => { const a = toWorld(frame, x, z), b = toWorld(frame, tx, tz); (i % 2 ? usherB : usherA).add({ ...looks(), x: a.x, z: a.z, y: floorLevel(a.x, a.z), angle: Math.atan2(b.x - a.x, b.z - a.z), top: vests[i % vests.length], bottom: 0x17191e, arm: welcome ? [.3, 1.5, .95, .55] : [.45, 1.45, .45, 1.45], move: [mode.still, i * 1.7, 1, 0] }); };
  post(p, -2.35, 3.3, -1, 8, 0); post(p, 2.35, 3.3, 1, 8, 1); post(r, axis - 1.75, 15.1, axis, 16.8, 2); post(r, axis + 1.75, 15.1, axis, 16.8, 3); post(r, axis - 1.5, 12.7, axis + .3, 14, 4); post(r, axis + 9.35, 12.9, axis + 4, 12.6, 5, false); post(r, axis - 9.3, 11.9, axis - 3, 12.6, 1, false); post(r, axis - 9.4, 3, axis - 9.4, -6, 2, false);
  // People arriving, leaving and passing along the corridor.
  const loops = walkingLoops(), walkerA = new Cast(cast, material, { detail: 1 }, 'walkers'), walkerB = new Cast(cast, material, { detail: 1, dress: true, long: true, sleeves: false }, 'walkers'), walkerC = new Cast(cast, material, { detail: 1, long: true }, 'walkers'), walkers = [];
  for (const [name, count] of [['right', few ? 12 : 22], ['centre', few ? 7 : 13], ['hallway', few ? 4 : 7]]) {
    const loop = new Loop(loops[name]), pace = name === 'hallway' ? 1.0 : name === 'right' ? 1.12 : 1.05; let s = 0;
    for (let i = 0; i < count; i++) { s = (i + .15 + random() * .5) * loop.length / count; const pair = i % 4 === 1 ? 2 : 1; for (let j = 0; j < pair; j++) { const kind = wide([walkerA, walkerB, walkerC], random), k = i % 7 === 3 && j ? .68 : .93 + random() * .11, look = looks({ k }), w = kind.add({ ...look, x: 0, y: 0, z: 0, angle: 0, arm: [0, .1, 0, .1], move: [mode.walk, random() * 6.28, pace / (.72 * k) * Math.PI, print()] }); Object.assign(w, { loop, s: s - j * .75, pace, side: j ? .16 : 0, kind, index: kind.people.length - 1 }); walkers.push(w); } }
  }
  const all = [...kinds, singerA, singerB, singerC, drummer, keys, lead, bass, usherA, usherB, walkerA, walkerB, walkerC]; all.forEach(c => c.build());

  // Soft contact shadows under everyone who is seen full length.
  const seen = [singerA, singerB, singerC, keys, lead, bass, usherA, usherB].flatMap(c => c.people), shadeCount = seen.length + walkers.length, spot = new THREE.Object3D();
  const shade = new THREE.InstancedMesh(new THREE.PlaneGeometry(.95, .95).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6, vertexShader: 'varying vec2 p; void main(){ p=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 p; void main(){ float a=max(0.,1.-length(p)); gl_FragColor=vec4(.02,.02,.03,a*a*.75); }' }), shadeCount);
  const shadow = (i, x, y, z) => { spot.position.set(x, y + .02, z); spot.updateMatrix(); shade.setMatrixAt(i, spot.matrix); }; seen.forEach((s, i) => shadow(walkers.length + i, s.x, s.y, s.z)); shade.frustumCulled = false; shade.renderOrder = -1; shade.name = 'contact shadows'; cast.add(shade);

  // Stage lighting: moving beams, pixel strips and a slow wash behind the cross.
  const glow = (vertex, fragment, extra = {}) => new THREE.ShaderMaterial({ uniforms: { t: uniforms.t }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: vertex, fragmentShader: fragment, ...extra }), out = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
  const beam = new THREE.InstancedMesh(new THREE.CylinderGeometry(.06, .62, 1, 18, 1, true).translate(0, -.5, 0), glow('varying vec2 vUv; varying float id; void main(){ vUv=uv; id=float(gl_InstanceID); gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }', `varying vec2 vUv; varying float id; uniform float t; void main(){ vec3 c=mix(vec3(.45,.25,1.),vec3(1.,.55,.12),.5+.5*sin(id*2.1+t*.5)); float a=vUv.y*vUv.y*.20*(.75+.25*sin(t*1.7+id)); gl_FragColor=vec4(c*a,a);${out}}`), 10); beam.frustumCulled = false; beam.name = 'stage beams'; beam.renderOrder = 4;
  const heads = Array.from({ length: 10 }, (_, i) => ({ ...toWorld(q, 12.7, -7.5 + i * 1.667), i })), o = new THREE.Object3D(); cast.add(beam);
  const dots = [], dot = new THREE.IcosahedronGeometry(.032, 0); for (const z of STRIPS) for (let y = 1.35; y < 4.5; y += .16) dots.push({ ...toWorld(q, r.D / 2 - .63, z), y: y + TERRACE });
  const strip = new THREE.InstancedMesh(dot, glow('varying float h; uniform float t; varying vec3 c; void main(){ vec4 w=instanceMatrix*vec4(position,1.); h=w.y; float k=.5+.5*sin(h*4.-t*2.6); c=mix(vec3(.35,.3,1.),vec3(1.,.9,1.),k)*(.45+.9*k); gl_Position=projectionMatrix*modelViewMatrix*w; }', `varying vec3 c; void main(){ gl_FragColor=vec4(c,1.);${out}}`, { transparent: false, blending: THREE.NormalBlending, depthWrite: true }), dots.length); dots.forEach((d, i) => { o.position.set(d.x, d.y, d.z); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix(); strip.setMatrixAt(i, o.matrix); }); strip.frustumCulled = false; strip.name = 'pixel strips'; cast.add(strip);
  for (const [z, colour, size] of [[-4.75, 'vec3(.42,.22,1.)', 2.6], [4.75, 'vec3(.10,.75,.62)', 2.2]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size * 1.25), glow('varying vec2 p; void main(){ p=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', `varying vec2 p; uniform float t; void main(){ float a=pow(max(0.,1.-length(p)),1.4)*(.42+.10*sin(t*.7)); gl_FragColor=vec4(${colour}*a,a);${out}}`)), w = toWorld(q, r.D / 2 - .57, z); m.position.set(w.x, TERRACE + 3.0, w.z); m.rotation.y = q.angle - Math.PI / 2; m.name = 'stage wash'; cast.add(m); }

  const m4 = new THREE.Object3D(), dirty = [walkerA, walkerB, walkerC], down = new THREE.Vector3(0, -1, 0), aim = new THREE.Vector3(); let near = true;
  function update(dt) {
    if (!near) return; uniforms.t.value = (uniforms.t.value + dt) % 5000; const t = uniforms.t.value;
    for (let i = 0; i < walkers.length; i++) { const w = walkers[i]; w.s = (w.s + dt * w.pace) % w.loop.length; const a = w.loop.at(w.s - .3), b = w.loop.at(w.s + .3), c = w.loop.at(w.s), dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, x = c.x * .5 + (a.x + b.x) * .25 - dz / l * w.side, z = c.z * .5 + (a.z + b.z) * .25 + dx / l * w.side; w.now = { x, z }; m4.position.set(x, floorLevel(x, z), z); m4.rotation.set(0, Math.atan2(dx, dz), 0); m4.scale.setScalar(w.k); m4.updateMatrix(); w.kind.mesh.setMatrixAt(w.index, m4.matrix); shadow(i, x, m4.position.y, z); } shade.instanceMatrix.needsUpdate = true;
    for (const d of dirty) if (d.mesh) d.mesh.instanceMatrix.needsUpdate = true;
    for (const h of heads) { aim.set(Math.sin(t * .35 + h.i * 1.3) * .55, -1, Math.cos(t * .28 + h.i * .9) * .35); const f = toWorld(q, 1, 0); aim.x += (q.x - f.x) * .55; aim.z += (q.z - f.z) * .55; aim.normalize(); o.position.set(h.x, TERRACE + 4.3, h.z); o.quaternion.setFromUnitVectors(down, aim); o.scale.set(1, 3.35 / -aim.y, 1); o.updateMatrix(); beam.setMatrixAt(h.i, o.matrix); } beam.instanceMatrix.needsUpdate = true;
  }
  update(0);
  return {
    group, walkers, loops, casts: all, counts: { congregation: kinds.reduce((s, k) => s + k.people.length, 0), team: line.length, band: 4, ushers: usherA.people.length + usherB.people.length, walkers: walkers.length }, update,
    /** Skip the crowd when the roof hides it, and everyone from far away. */
    watch(camera) { const d = Math.hypot(camera.position.x - r.x - place.x, camera.position.z - r.z - place.z); near = group.visible = d < 190; crowd.visible = d < 75 && camera.position.y < TERRACE + 7.5; },
    setLighting({ direction, color, intensity, sky, fill }) { uniforms.sunDir.value.copy(direction); uniforms.sunColor.value.set(color).multiplyScalar(intensity); uniforms.sky.value.setRGB(...sky).multiplyScalar(fill); uniforms.floorGlow.value.set(0x8c7a5c).multiplyScalar(fill); }
  };
}
