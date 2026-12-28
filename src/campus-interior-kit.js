import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Shared materials, walls, furniture and lettering for the campus interiors. Metres throughout. */
export const P = (x, z) => ({x, z});
export const next = (ring, i) => ring[(i + 1) % ring.length];
export const lerp = (a, b, t) => P(THREE.MathUtils.lerp(a.x, b.x, t), THREE.MathUtils.lerp(a.z, b.z, t));
export const distance = (a, b) => Math.hypot(b.x - a.x, b.z - a.z);
export const shot = (name, position, target) => ({name, position, target});
/** Repeatable variation: the same floor always looks the same. */
export const vary = n => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };

/** Walls are drawn to this height in a cutaway; the rest appears at eye level. */
export const CUT = 2.5;

export function contains(ring, {x, z}) {
  let inside = false;
  ring.forEach((a, i) => {
    const b = next(ring, i);
    if ((a.z > z) !== (b.z > z) && x < a.x + (b.x - a.x) * (z - a.z) / (b.z - a.z)) inside = !inside;
  });
  return inside;
}

// colour, roughness, surface pattern
const shades = {
  ivory: [0xd9d2c4, .72, 'plaster'], plaster: [0xebe5d7, .86, 'plaster'], cream: [0xe6d9b8, .86, 'plaster'], mint: [0xb9cdb8, .86, 'plaster'],
  concrete: [0xa09c92, .88, 'concrete'], rawConcrete: [0x89847a, .92, 'concrete'], screed: [0x7f7768, .74, 'concrete'],
  tile: [0xd9c8a6, .4, 'tile'], greyTile: [0xb4b6ae, .42, 'tile'], polished: [0x8d928f, .36, 'terrazzo'], blueFloor: [0x46586a, .5, 'concrete'],
  parquet: [0x4a3227, .55, 'parquet'], ceilingTile: [0xf0eee6, .95, 'acoustic'], soffit: [0xf0ede4, .92, 'plaster'], plankCeiling: [0x7c4527, .3, 'plank'],
  batten: [0x9c6238, .5, 'batten'], white: [0xf3f0e9, .6], dark: [0x252b2d, .8], steel: [0x78848a, .38], chrome: [0xc9ced0, .2], greySteel: [0x5f6d79, .5],
  timber: [0x9a5c36, .36, 'boards'], paleWood: [0xc99a68, .5, 'wood'], oak: [0xb98450, .5, 'wood'], oakEnd: [0xb98450, .5, 'upright'], walnut: [0x563024, .48, 'wood'], desktop: [0x7d4a2c, .4, 'wood'],
  redFrame: [0x863638, .5], ruby: [0x9c1c26, .92, 'carpet'], carpet: [0x27304f, 1, 'carpet'], maroon: [0x4b2528, 1, 'carpet'], greyCarpet: [0x595e63, 1, 'carpet'],
  lecture: [0x425463, .94, 'carpet'], pad: [0xcfd3cb, .7], glass: [0xb4d6dd, .12], water: [0x6fa6a4, .1], paper: [0xe5d8b9, .86], green: [0x3f5c4c, .82], blue: [0x31597a, .74], navy: [0x20324f, .78],
  gold: [0xb5894c, .5], bright: [0xfaf8ee, .52], amber: [0xffd498, .45], screenGlow: [0x7fb1d6, .4], black: [0x14191e, .6], blackTop: [0x1d1f22, .42], foliage: [0x3f6848, .92], leaf: [0x5b8450, .9],
  equipBlue: [0x7fb0bd, .42], equipTeal: [0x5f8f88, .5], equipRed: [0xa3322b, .5], equipCream: [0xd9cfb3, .5], teal: [0x3e7f88, .55], trimBlue: [0x3a67a0, .5], curtain: [0xb98d5e, .95],
  brown1: [0x4a2f22, .72], brown2: [0x6b4531, .72], brown3: [0x3a261d, .72], shirtA: [0xd8dde2, .9], shirtB: [0x7c2f36, .9], shirtC: [0x2f5a86, .9], shirtD: [0xa8895a, .9], denim: [0x2c3a52, .9],
  bookBrown: [0x5a3a2a, .72, 'books'],
  bookNavy: [0x26395c, .72, 'books'],
  bookRed: [0x7d2e30, .72, 'books'],
  bookGreen: [0x3d5a49, .72, 'books'],
  bookBlack: [0x24262a, .72, 'books'],
  bookBlue: [0x35597a, .72, 'books'],
  bookCream: [0xcfc3a3, .72, 'books'],
  bookWine: [0x57282f, .72, 'books'],
  carWhite: [0xe8e9e8, .25], carSilver: [0x9aa1a6, .25], carRed: [0x7c1f22, .25], carDark: [0x22262b, .22],
};

const noise = `
varying vec3 vKitP; varying vec3 vKitN;
float kitHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float kitNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(kitHash(i),kitHash(i+vec2(1,0)),f.x),mix(kitHash(i+vec2(0,1)),kitHash(i+vec2(1,1)),f.x),f.y);}
float kitLine(float c,float w){float f=fwidth(c);return (1.-smoothstep(w,w+f*1.3,abs(fract(c-.5)-.5)))*clamp(1.3-f*2.4,0.,1.);}
float kitFade(vec2 p){return clamp(1.4-max(fwidth(p.x),fwidth(p.y))*1.6,0.,1.);}
`;
// Each pattern reads p (metres on the face) and scales the base colour by k.
const patterns = {
  plaster: 'k=.965+.05*kitNoise(p*1.3);if(abs(vKitN.y)<.5)k*=mix(.8,1.,smoothstep(-.05,.75,vKitP.y));',
  concrete: 'k=.84+.17*kitNoise(p*.9)+.11*kitNoise(p*4.7);',
  tile: 'vec2 c=p/.6;k=.955+.06*kitHash(floor(c))+.03*kitNoise(p*6.);k*=1.-.24*max(kitLine(c.x,.006),kitLine(c.y,.006));',
  terrazzo: 'vec2 c=p*34.;k=.95+.05*kitNoise(p*.8)+(kitHash(floor(c))-.5)*.16*kitFade(c);k*=1.-.12*max(kitLine(p.x/2.4,.003),kitLine(p.y/2.4,.003));',
  parquet: 'vec2 c=p/.3;float o=mod(floor(c.x)+floor(c.y),2.);float s=o>.5?c.x*4.:c.y*4.;k=.78+.34*kitHash(vec2(floor(s),floor(c.x)+floor(c.y)*7.));k*=1.-.22*kitLine(s,.03);',
  acoustic: 'vec2 c=p/.6;k=1.-.26*max(kitLine(c.x,.014),kitLine(c.y,.014));vec2 d=p*70.;k*=1.-.10*step(.82,kitHash(floor(d)))*kitFade(d);',
  plank: 'float c=p.x/.1;float id=floor(c);float run=floor(p.y/2.7+kitHash(vec2(id,3.))*4.);k=.72+.46*kitHash(vec2(id,run));k*=.93+.14*kitNoise(vec2(p.x*55.,p.y*1.8));k*=1.-.5*kitLine(c,.035);',
  boards: 'float c=p.y/.14;float id=floor(c);float run=floor(p.x/1.9+kitHash(vec2(id,5.))*4.);k=.84+.26*kitHash(vec2(id,run));k*=.93+.14*kitNoise(vec2(p.y*55.,p.x*1.8));k*=1.-.34*kitLine(c,.012);',
  batten: 'float c=p.x/.11;float f=abs(fract(c)-.5);float near=clamp(1.3-fwidth(c)*2.,0.,1.);k=(.86+.26*kitHash(vec2(floor(c),1.)))*mix(.8,mix(1.05,.36,smoothstep(.31,.40,f)),near);',
  wood: 'k=.88+.17*kitNoise(vec2(p.x*2.1,p.y*31.))+.07*kitNoise(p*2.);',
  upright: 'k=.88+.17*kitNoise(vec2(p.x*31.,p.y*2.1))+.07*kitNoise(p*2.);',
  books: 'float c=p.x/.031+floor(p.y/.385)*3.7;float id=floor(c);k=.62+.85*kitHash(vec2(id,floor(p.y/.385)));k*=1.-.42*kitLine(c,.03);float band=fract(p.y/.385);k*=1.+.5*step(.38,band)*step(band,.46)*step(.45,kitHash(vec2(id,9.)))*kitFade(vec2(c));',
  carpet: 'vec2 c=p*120.;k=.93+.05*kitNoise(p*3.)+(kitHash(floor(c))-.5)*.3*kitFade(c);',
};

function patterned(material, name) {
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vKitP; varying vec3 vKitN;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 kitP=vec4(transformed,1.);vec3 kitN=normal;
        #ifdef USE_INSTANCING
          kitP=instanceMatrix*kitP;kitN=mat3(instanceMatrix)*kitN;
        #endif
        vKitP=kitP.xyz;vKitN=normalize(kitN);`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${noise}`)
      .replace('#include <map_fragment>', `{vec3 kitA=abs(vKitN);vec2 p=kitA.y>.6?vKitP.xz:(kitA.x>kitA.z?vKitP.zy:vKitP.xy);float k=1.;${patterns[name]}diffuseColor.rgb*=k;}`);
  };
  material.customProgramCacheKey = () => `kit-${name}`;
}

export class FloorMesh {
  constructor(ring, eye) {
    this.ring = ring;
    this.ceiling = 3.1;
    // Long buildings are seen from further away, so their room names grow.
    const across = Math.max(...ring.map(p => p.x)) - Math.min(...ring.map(p => p.x));
    this.captionScale = Math.min(1.8, Math.max(1, across / 48));
    this.root = new THREE.Group();
    this.enclosure = new THREE.Group();
    this.enclosure.visible = eye;
    this.captions = new THREE.Group();
    this.captions.visible = !eye;
    this.root.add(this.enclosure, this.captions);
    this.materials = new Map();
    this.batches = new Map();
    this.loose = new Map();
    this.letters = [];
    this.people = 0;
    this.geometries = {
      box: new THREE.BoxGeometry(1, 1, 1), round: new THREE.CylinderGeometry(.5, .5, 1, 20),
      cushion: new RoundedBoxGeometry(1, 1, 1, 1, .16), ball: new THREE.SphereGeometry(.5, 14, 10),
      wheel: new THREE.CylinderGeometry(.5, .5, 1, 18).rotateZ(Math.PI / 2), drum: new THREE.CylinderGeometry(.5, .5, 1, 20).rotateX(Math.PI / 2),
      capsule: new THREE.CapsuleGeometry(.5, 1, 5, 12).scale(1, .5, 1),
      cone: new THREE.CylinderGeometry(.5, .32, 1, 18),
    };
  }

  material(key) {
    if (!this.materials.has(key)) {
      const [color, roughness, pattern] = shades[key];
      const material = new THREE.MeshStandardMaterial({color, roughness, side: THREE.DoubleSide, shadowSide: THREE.BackSide});
      if (pattern) patterned(material, pattern);
      if (['steel', 'chrome', 'greySteel'].includes(key)) material.metalness = key === 'chrome' ? .85 : .45;
      if (key === 'glass') Object.assign(material, {transparent: true, opacity: .2, depthWrite: false});
      if (key === 'water') Object.assign(material, {transparent: true, opacity: .7});
      if (['bright', 'amber', 'screenGlow'].includes(key)) {material.emissive.set(color); material.emissiveIntensity = key === 'screenGlow' ? .38 : .95;}
      this.materials.set(key, material);
    }
    return this.materials.get(key);
  }

  part(key, position, scale, rotation = 0, overhead = false, primitive = 'box') {
    const id = `${key}/${overhead}/${primitive}`;
    if (!this.batches.has(id)) this.batches.set(id, {key, overhead, primitive, parts: []});
    this.batches.get(id).parts.push({position, scale, rotation});
  }

  box(key, x, y, z, width, height, depth, rotation = 0, overhead = false) { this.part(key, [x, y, z], [width, height, depth], rotation, overhead); }
  soft(key, x, y, z, width, height, depth, rotation = 0) { this.part(key, [x, y, z], [width, height, depth], rotation, false, 'cushion'); }
  round(key, x, y, z, diameter, height, overhead = false) { this.part(key, [x, y, z], [diameter, height, diameter], 0, overhead, 'round'); }
  ball(key, x, y, z, w, h = w, d = w, rotation = 0) { this.part(key, [x, y, z], [w, h, d], rotation, false, 'ball'); }
  /** Cylinder lying along local x, turned by rotation. */
  barrel(key, x, y, z, diameter, length, rotation = 0) { this.part(key, [x, y, z], [length, diameter, diameter], rotation, false, 'wheel'); }

  edge(key, a, b, y, height, depth, overhead = false) {
    if (height <= 0 || distance(a, b) < .01) return;
    const center = lerp(a, b, .5);
    this.box(key, center.x, y, center.z, distance(a, b), height, depth, Math.atan2(a.z - b.z, b.x - a.x), overhead);
  }

  mesh(key, geometry, overhead = false) {
    const id = `${key}/${overhead}`;
    if (!this.loose.has(id)) this.loose.set(id, {key, overhead, list: []});
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    if (flat !== geometry) geometry.dispose();
    for (const name of Object.keys(flat.attributes)) if (!['position', 'normal'].includes(name)) flat.deleteAttribute(name);
    if (!flat.attributes.normal) flat.computeVertexNormals();
    this.loose.get(id).list.push(flat);
  }

  along(key, geometry, from, to, overhead) {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), direction = b.clone().sub(a).normalize();
    geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), direction));
    a.lerp(b, .5);
    this.mesh(key, geometry.translate(a.x, a.y, a.z), overhead);
  }
  beam(key, from, to, h, d, overhead = false) { this.along(key, new THREE.BoxGeometry(Math.hypot(...from.map((v, i) => to[i] - v)), h, d), from, to, overhead); }
  pipe(key, from, to, diameter, overhead = false) { this.along(key, new THREE.CylinderGeometry(diameter / 2, diameter / 2, Math.hypot(...from.map((v, i) => to[i] - v)), 14).rotateZ(Math.PI / 2), from, to, overhead); }
  /** A run of pipe with rounded elbows. */
  run(key, points, diameter, overhead = false) {
    points.forEach((p, i) => { if (i) this.pipe(key, points[i - 1], p, diameter, overhead); if (i && i < points.length - 1) this.mesh(key, new THREE.SphereGeometry(diameter / 2, 14, 10).translate(...p), overhead); });
  }

  slab(key, ring, y, depth, holes = [], overhead = false) {
    const path = points => points.map(({x, z}) => new THREE.Vector2(x, -z));
    const shape = new THREE.Shape(path(ring));
    shape.holes = holes.map(hole => new THREE.Path(path(hole)));
    this.mesh(key, new THREE.ExtrudeGeometry(shape, {depth, bevelEnabled: false}).rotateX(-Math.PI / 2).translate(0, y - depth, 0), overhead);
  }
  rect(key, x0, z0, x1, z1, y, depth, overhead = false) { this.box(key, (x0 + x1) / 2, y - depth / 2, (z0 + z1) / 2, x1 - x0, depth, z1 - z0, 0, overhead); }

  /** Curved sheet: a y,z profile carried from x0 to x1. */
  sheet(key, profile, x0, x1, overhead = false) {
    const position = [];
    profile.slice(1).forEach(([z1, y1], i) => { const [z0, y0] = profile[i]; position.push(x0, y0, z0, x1, y0, z0, x1, y1, z1, x0, y0, z0, x1, y1, z1, x0, y1, z1); });
    const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.computeVertexNormals();
    this.mesh(key, geometry, overhead);
  }

  fits(x, z, margin = .45, hole = []) {
    return [-margin, margin].every(dx => [-margin, margin].every(dz => {
      const point = P(x + dx, z + dz);
      return contains(this.ring, point) && !contains(hole, point);
    }));
  }

  /** Lettering on a wall or hanging sign; it faces the given turn. */
  sign(text, x, y, z, w, h, {facing = 0, ink = '#ffffff', ground = '#23405f', both = false} = {}) {
    this.letters.push({text, x, y, z, w, h, facing, ink, ground, flat: false});
    if (both) this.letters.push({text, x, y, z, w, h, facing: facing + Math.PI, ink, ground, flat: false});
  }
  /** Room name laid over the cutaway. */
  caption(text, x, z, w = 4.2) {
    const lines = text.split('\n').length;
    w *= this.captionScale;
    this.letters.push({text, x, y: CUT + .32, z, w, h: w * .15 * lines + .12, facing: 0, ink: '#ffffff', ground: '#16242ee0', flat: true});
  }

  lettering() {
    if (!this.letters.length) return;
    const columns = 4, cellW = 512, cellH = 128, rows = Math.ceil(this.letters.length / columns);
    const material = new THREE.MeshBasicMaterial({color: 0xffffff, transparent: true, toneMapped: false});
    if (typeof document !== 'undefined') {
      const canvas = document.createElement('canvas');
      canvas.width = columns * cellW; canvas.height = rows * cellH;
      const ink = canvas.getContext('2d');
      this.letters.forEach(({text, w, h, ink: color, ground}, i) => {
        const lines = text.split('\n'), H = h * 100, W = w * 100;
        ink.setTransform(cellW / W, 0, 0, cellH / H, (i % columns) * cellW, Math.floor(i / columns) * cellH);
        ink.fillStyle = ground; ink.fillRect(0, 0, W, H);
        ink.fillStyle = color; ink.textAlign = 'center'; ink.textBaseline = 'middle';
        let size = H / lines.length * .66;
        ink.font = `700 ${size}px Arial, sans-serif`;
        const widest = Math.max(...lines.map(line => ink.measureText(line).width));
        if (widest > W * .9) ink.font = `700 ${size *= W * .9 / widest}px Arial, sans-serif`;
        lines.forEach((line, n) => ink.fillText(line, W / 2, H * (n + .53) / lines.length));
      });
      material.map = new THREE.CanvasTexture(canvas);
      material.map.colorSpace = THREE.SRGBColorSpace;
      material.map.anisotropy = 8;
    }
    this.letterMaterial = material;
    for (const flat of [false, true]) {
      const list = this.letters.map((entry, i) => ({...entry, i})).filter(entry => entry.flat === flat);
      if (!list.length) continue;
      const geometry = mergeGeometries(list.map(({x, y, z, w, h, facing, i}) => {
        const plane = new THREE.PlaneGeometry(w, h), uv = plane.attributes.uv, inset = .004;
        for (let n = 0; n < 4; n++) uv.setXY(n, (i % columns + inset + uv.getX(n) * (1 - 2 * inset)) / columns, 1 - (Math.floor(i / columns) + 1 - (inset + uv.getY(n) * (1 - 2 * inset))) / rows);
        return (flat ? plane.rotateX(-Math.PI / 2) : plane.rotateY(facing)).translate(x, y, z);
      }));
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = flat ? 'captions' : 'signs';
      (flat ? this.captions : this.root).add(mesh);
    }
  }

  finish() {
    const transform = new THREE.Object3D(), clear = ['glass', 'water', 'bright', 'amber'];
    const place = (mesh, key, overhead) => {
      mesh.name = key;
      // Ceilings do not block the overhead light, so furniture still grounds itself.
      mesh.castShadow = !overhead && !clear.includes(key);
      mesh.receiveShadow = !clear.includes(key);
      (overhead ? this.enclosure : this.root).add(mesh);
    };
    for (const {key, overhead, primitive, parts} of this.batches.values()) {
      const mesh = new THREE.InstancedMesh(this.geometries[primitive], this.material(key), parts.length);
      parts.forEach(({position, scale, rotation}, i) => {
        transform.position.set(...position);
        transform.scale.set(...scale);
        transform.rotation.y = rotation;
        transform.updateMatrix();
        mesh.setMatrixAt(i, transform.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      place(mesh, key, overhead);
    }
    for (const {key, overhead, list} of this.loose.values()) {
      place(new THREE.Mesh(mergeGeometries(list), this.material(key)), key, overhead);
      list.forEach(geometry => geometry.dispose());
    }
    this.lettering();
    return this.root;
  }

  dispose() {
    const geometries = new Set(Object.values(this.geometries));
    this.root.traverse(node => {
      if (node.geometry) geometries.add(node.geometry);
      if (node.isInstancedMesh) node.dispose();
    });
    geometries.forEach(geometry => geometry.dispose());
    for (const material of this.materials.values()) material.dispose();
    this.letterMaterial?.map?.dispose();
    this.letterMaterial?.dispose();
  }
}

/**
 * Wall from a to b. Openings: {at, w, h, type: 'door'|'gap'|'window', sill, label, leaf}, at in metres from a.
 * out: which side is the corridor (+1 is left of travel from a to b), for door plates and swing.
 */
export function wall(m, a, b, {openings = [], color = 'plaster', thick = .12, top = m.ceiling, out = 1, glass = false, leaf = 'walnut', skirting = 'dark'} = {}) {
  const length = distance(a, b), d = P((b.x - a.x) / length, (b.z - a.z) / length), yaw = Math.atan2(-d.z, d.x);
  const at = t => P(a.x + d.x * t, a.z + d.z * t), n = P(d.z * out, -d.x * out);
  // The part above the cut line is hidden in the cutaway.
  const piece = (key, t0, t1, y0, y1, depth = thick) => {
    if (t1 - t0 < .02) return;
    const low = Math.min(y1, CUT);
    if (low > y0) m.edge(key, at(t0), at(t1), (y0 + low) / 2, low - y0, depth);
    if (y1 > CUT) m.edge(key, at(t0), at(t1), (Math.max(y0, CUT) + y1) / 2, y1 - Math.max(y0, CUT), depth, true);
  };
  const solid = (t0, t1) => {
    if (t1 - t0 < .02) return;
    if (!glass) {
      piece(color, t0, t1, 0, top);
      if (skirting) m.edge(skirting, at(t0), at(t1), .05, .1, thick + .024);
      return;
    }
    piece('glass', t0, t1, .1, Math.min(top, 2.4), .03);
    piece(color, t0, t1, 2.4, top, thick);
    m.edge('steel', at(t0), at(t1), .06, .12, .07);
    m.edge('steel', at(t0), at(t1), 2.4, .07, .07);
    const panes = Math.max(1, Math.round((t1 - t0) / 1.2));
    for (let i = 0; i <= panes; i++) { const p = at(t0 + (t1 - t0) * i / panes); m.box('steel', p.x, 1.22, p.z, .05, 2.36, .07, yaw); }
    // Frosted band at desk height.
    m.edge('pad', at(t0), at(t1), 1.12, .34, .034);
  };
  let from = 0;
  for (const {at: mid, w = .95, h = 2.1, type = 'door', sill = .9, label, leaf: panel = leaf, double = false} of [...openings].sort((p, q) => p.at - q.at)) {
    const t0 = mid - w / 2, t1 = mid + w / 2;
    solid(from, t0);
    from = t1;
    const head = type === 'window' ? sill + h : h;
    piece(color, t0, t1, head, top);
    if (type === 'window') {
      piece(color, t0, t1, 0, sill);
      m.edge('glass', at(t0), at(t1), sill + h / 2, h, .03);
      for (const y of [sill, sill + h]) m.edge('greySteel', at(t0), at(t1), y, .05, .09);
      const lights = Math.max(1, Math.round(w / .8));
      for (let i = 0; i <= lights; i++) { const p = at(t0 + w * i / lights); m.box('greySteel', p.x, sill + h / 2, p.z, .045, h, .08, yaw); }
      m.edge('white', at(t0 - .05), at(t1 + .05), sill - .03, .05, thick + .12);
      continue;
    }
    for (const t of [t0 + .03, t1 - .03]) { const p = at(t); m.box(glass ? 'steel' : 'white', p.x, h / 2, p.z, .06, h, thick + .05, yaw); }
    m.edge(glass ? 'steel' : 'white', at(t0), at(t1), h - .03, .06, thick + .05);
    if (type === 'door') for (const side of double ? [0, 1] : [0]) {
      const hinge = at(side ? t1 - .06 : t0 + .06), width = (double ? w / 2 : w) - .09;
      const turn = side ? yaw + Math.PI + 1.2 * out : yaw - 1.2 * out, c = Math.cos(turn), s = -Math.sin(turn);
      const p = P(hinge.x + c * width / 2, hinge.z + s * width / 2);
      m.box(glass ? 'glass' : panel, p.x, h / 2 - .03, p.z, width, h - .08, .045, turn);
      const handle = P(hinge.x + c * (width - .09), hinge.z + s * (width - .09));
      m.box('chrome', handle.x, 1.02, handle.z, .13, .03, .13, turn);
      if (!glass) m.box('glass', p.x + c * width * .2, 1.6, p.z + s * width * .2, .16, .55, .06, turn);
    }
    if (label) {
      const p = at(Math.min(length - .45, t1 + .5));
      m.sign(label, p.x + n.x * (thick / 2 + .02), 1.62, p.z + n.z * (thick / 2 + .02), .72, .24, {facing: Math.atan2(n.x, n.z)});
    }
  }
  solid(from, length);
}

/** Rectangular room centred on x,z. door names the side it opens on: n, s, e or w. */
export function room(m, x, z, w, d, {door = 's', at = 0, wide = .95, label, caption, glass = false, color, leaf, inner = {}, sides = 'nsew', double = false} = {}) {
  const corners = {nw: P(x - w / 2, z - d / 2), ne: P(x + w / 2, z - d / 2), se: P(x + w / 2, z + d / 2), sw: P(x - w / 2, z + d / 2)};
  // Travel clockwise seen from above, so the outside is always on the same hand.
  for (const [side, a, b] of [['n', corners.nw, corners.ne], ['e', corners.ne, corners.se], ['s', corners.se, corners.sw], ['w', corners.sw, corners.nw]]) {
    if (!sides.includes(side)) continue;
    const length = distance(a, b), sign = side === 's' || side === 'w' ? -1 : 1;
    const openings = [...(inner[side] || [])];
    if (door === side) openings.push({at: length / 2 + sign * at, w: wide, label, double});
    wall(m, a, b, {openings, out: 1, glass: glass && side === door, ...(color && {color}), ...(leaf && {leaf})});
  }
  if (caption) m.caption(caption, x, z, Math.min(w * .92, 5.2));
}

/** External wall following the outline: solid or glazed bays between frames. */
export function perimeter(m, {height = m.ceiling, rail = .6, frame = 'steel', glazing = true, doors = [], color = 'ivory'} = {}) {
  m.ring.forEach((a, i) => {
    const b = next(m.ring, i), length = distance(a, b), count = Math.max(1, Math.round(length / 2.6));
    for (let bay = 0; bay < count; bay++) {
      const left = lerp(a, b, bay / count), right = lerp(a, b, (bay + 1) / count);
      const door = doors.includes(i) && bay === Math.floor(count / 2);
      if (!door) m.edge(color, left, right, rail / 2, rail, .31);
      m.edge(glazing ? 'glass' : 'plaster', left, right, (height + rail) / 2, height - rail, glazing ? .04 : .2, true);
      m.box(frame, left.x, height / 2, left.z, .09, height, .12, Math.atan2(a.z - b.z, b.x - a.x), true);
      if (glazing && !door) m.edge(frame, left, right, rail + .03, .06, .14);
    }
    if (glazing) for (const y of [height - .05, rail + (height - rail) * .7]) m.edge(frame, a, b, y, .07, .13, true);
  });
}

export function person(m, x, z, {facing = 0, seated = false, y = 0} = {}) {
  const n = ++m.people * 3.7 + x + z, skin = ['brown1', 'brown2', 'brown3'][Math.floor(vary(n) * 3)], top = ['shirtA', 'shirtB', 'shirtC', 'shirtD', 'navy', 'green'][Math.floor(vary(n + 1) * 6)], legs = vary(n + 2) > .5 ? 'denim' : 'black';
  const c = Math.cos(facing), s = Math.sin(facing), size = .95 + vary(n + 3) * .09;
  // Local right and forward offsets; a figure faces away from the back of its chair.
  const put = (kind, key, right, up, forward, w, h, d) => m.part(key, [x + right * c - forward * s, y + up * size, z - right * s - forward * c], [w, h * size, d], facing, false, kind);
  const hip = seated ? .56 : .92, chest = hip + .3;
  put('capsule', top, 0, chest - .01, 0, .37, .66, .23);
  put('ball', top, 0, hip + .5, 0, .44, .17, .2);
  put('round', skin, 0, hip + .62, 0, .11, .13, .11);
  put('ball', skin, 0, hip + .77, .005, .175, .235, .2);
  put('ball', 'black', 0, hip + .815, -.015, .187, .17, .2);
  for (const side of [-1, 1]) {
    if (seated) {
      put('cushion', legs, side * .1, .5, .22, .155, .15, .5);
      put('round', legs, side * .1, .25, .43, .115, .44, .115);
      put('cushion', 'black', side * .1, .04, .49, .1, .08, .26);
      put('capsule', top, side * .225, hip + .34, .04, .1, .36, .11);
      put('ball', skin, side * .19, hip + .2, .2, .075, .075, .36);
    } else {
      put('cone', legs, side * .095, .46, 0, .17, .92, .17);
      put('cushion', 'black', side * .095, .04, .05, .1, .08, .27);
      put('capsule', top, side * .23, hip + .33, 0, .1, .4, .11);
      put('capsule', skin, side * .238, hip + .05, .02, .068, .34, .07);
    }
  }
}

export function chair(m, x, z, {y = 0, color = 'navy', facing = 0, style = 'student'} = {}) {
  const c = Math.cos(facing), s = Math.sin(facing), at = (dx, dz) => [x + dx * c + dz * s, z - dx * s + dz * c];
  const put = (kind, key, dx, up, dz, w, h, d) => { const [px, pz] = at(dx, dz); m.part(key, [px, y + up, pz], [w, h, d], facing, false, kind); };
  if (style === 'theatre') {
    put('cushion', color, 0, .44, 0, .5, .13, .45);
    put('cushion', color, 0, .74, .23, .5, .62, .12);
    put('box', 'black', 0, .2, .1, .09, .4, .3);
    for (const side of [-1, 1]) { put('box', 'black', side * .275, .42, .08, .045, .42, .32); put('cushion', 'walnut', side * .275, .645, .04, .07, .05, .42); }
  } else if (style === 'covered') {
    put('cushion', 'white', 0, .25, 0, .46, .5, .46);
    put('cushion', 'white', 0, .7, .2, .44, .56, .1);
  } else if (style === 'office') {
    put('cushion', color, 0, .47, 0, .52, .11, .5);
    put('cushion', color, 0, .83, .25, .49, .62, .1);
    put('round', 'chrome', 0, .25, 0, .06, .34, .06);
    for (const turn of [0, Math.PI / 3, -Math.PI / 3]) m.part('black', [x, y + .07, z], [.6, .05, .06], facing + turn);
    for (const side of [-1, 1]) { put('box', 'black', side * .29, .66, .02, .05, .04, .3); put('box', 'black', side * .29, .55, .1, .035, .2, .035); }
  } else if (style === 'stool') {
    put('round', 'desktop', 0, .66, 0, .34, .05, .34);
    for (const dx of [-.12, .12]) for (const dz of [-.12, .12]) put('box', 'walnut', dx, .32, dz, .035, .64, .035);
  } else {
    put('cushion', color, 0, .45, 0, .43, .07, .42);
    put('cushion', color, 0, .76, .2, .42, .3, .05);
    for (const dx of [-.19, .19]) { put('box', 'steel', dx, .22, -.17, .025, .44, .025); put('box', 'steel', dx, .45, .2, .025, .9, .025); }
  }
}

export function computer(m, x, z, facing = 0, y = .8) {
  const c = Math.cos(facing), s = Math.sin(facing), put = (key, dz, up, w, h, d) => m.box(key, x + dz * s, y + up, z + dz * c, w, h, d, facing);
  put('black', 0, .012, .2, .02, .16); put('black', -.01, .1, .05, .16, .04); put('black', 0, .28, .52, .32, .03); put('screenGlow', .018, .28, .48, .275, .006); put('black', .3, .012, .4, .018, .14);
}

export function table(m, x, z, w, d, {color = 'paleWood', seats = 2, dividers = false, computers = false, people = 0, style = 'student', chairs = 'navy'} = {}) {
  m.box(color, x, .74, z, w, .035, d);
  m.box(color, x, .68, z, w - .1, .08, d - .1);
  for (const end of [-1, 1]) for (const side of [-1, 1]) m.box('steel', x + end * (w / 2 - .07), .35, z + side * (d / 2 - .07), .04, .7, .04);
  if (dividers) {
    m.box(color, x, .97, z, w, .43, .03);
    for (let i = 0; i <= seats; i++) m.box(color, x + (i / seats - .5) * (w - .03), .97, z, .03, .43, d * .82);
  }
  for (let i = 0; i < seats; i++) {
    const px = x + ((i + .5) / seats - .5) * w;
    for (const side of [1, -1]) {
      const facing = side > 0 ? 0 : Math.PI, pz = z + side * (d / 2 + .22), pick = vary(px * 3.1 + pz * 7.7);
      chair(m, px + (pick - .5) * .08, pz + side * pick * .12, {facing, style, color: chairs});
      if (computers) computer(m, px, z + side * .14, facing);
      else if (pick > .55) { m.box('paper', px - .1, .765, z + side * d * .27, .21, .012, .29, pick); if (pick > .8) m.box(pick > .9 ? 'blue' : 'redFrame', px + .2, .775, z + side * d * .24, .17, .035, .24, -pick); }
      if (pick < people) person(m, px, pz + side * .04, {facing, seated: true});
    }
  }
}

export function desk(m, x, z, {executive = false, occupied = false, facing = 0} = {}) {
  const c = Math.cos(facing), s = Math.sin(facing), at = (dx, dz) => [x + dx * c + dz * s, z - dx * s + dz * c], w = executive ? 2.1 : 1.5, d = executive ? .95 : .75, wood = executive ? 'walnut' : 'paleWood';
  const put = (key, dx, y, dz, ww, h, dd) => { const [px, pz] = at(dx, dz); m.box(key, px, y, pz, ww, h, dd, facing); };
  put(wood, 0, .74, 0, w, .045, d); put(wood, 0, .45, -d / 2 + .04, w - .1, .52, .03);
  for (const side of [-1, 1]) put(wood, side * (w / 2 - .03), .36, 0, .04, .72, d - .06);
  put(wood, w / 2 - .27, .38, .05, .42, .56, d - .16);
  for (let i = 0; i < 3; i++) put('chrome', w / 2 - .27, .22 + i * .18, d / 2 - .02, .14, .018, .02);
  const [cx, cz] = at(-.25, -.06); computer(m, cx, cz, facing, .765);
  put('paper', .42, .775, .12, .22, .03, .3); put('paper', .5, .8, -.14, .3, .06, .22);
  const [sx, sz] = at(-.2, d / 2 + .38); chair(m, sx, sz, {style: 'office', color: 'black', facing});
  if (occupied) person(m, sx, sz, {facing, seated: true});
  for (const side of executive ? [-.5, .5] : [.1]) { const [vx, vz] = at(side, -d / 2 - .5); chair(m, vx, vz, {facing: facing + Math.PI, color: executive ? 'black' : 'navy'}); }
}

export function cabinet(m, x, z, w, {facing = 0, height = 1.9, color = 'greySteel', depth = .42} = {}) {
  const n = Math.max(1, Math.round(w / .85)), c = Math.cos(facing), s = Math.sin(facing);
  m.box(color, x, height / 2, z, w, height, depth, facing);
  for (let i = 0; i < n; i++) {
    const dx = ((i + .5) / n - .5) * w, f = depth / 2 + .006;
    m.box('black', x + (dx - w / n / 2) * c + f * s, height / 2, z - (dx - w / n / 2) * s + f * c, .008, height * .94, .006, facing);
    m.box('chrome', x + (dx + w / n * .34) * c + (f + .012) * s, height * .55, z - (dx + w / n * .34) * s + (f + .012) * c, .02, .14, .02, facing);
  }
}

export function plant(m, x, z, scale = 1) {
  m.part('ivory', [x, .22 * scale, z], [.4 * scale, .44 * scale, .4 * scale], 0, false, 'round');
  // Upright blades around a short stem.
  for (let i = 0; i < 22; i++) { const a = i * 2.4, r = (.03 + vary(i + x) * .17) * scale, h = (.4 + vary(i * 2 + z) * .55) * scale; m.ball(i % 3 ? 'foliage' : 'leaf', x + Math.cos(a) * r, .42 * scale + h / 2, z + Math.sin(a) * r, .035 * scale, h, .11 * scale, a); }
}

/** Louvred fluorescent troffer in a ceiling. */
export function troffer(m, x, z, y, w = 1.2, d = .6, louvre = true) {
  m.box('white', x, y - .01, z, w + .06, .06, d + .06, 0, true);
  m.box('bright', x, y - .035, z, w, .03, d, 0, true);
  if (louvre) { for (let i = 1; i < 8; i++) m.box('chrome', x + (i / 8 - .5) * w, y - .06, z, .012, .04, d, 0, true); for (const dz of [-d / 6, d / 6]) m.box('chrome', x, y - .06, z + dz, w, .04, .012, 0, true); }
}
/** Bare single tube on a batten. */
export function tube(m, x, z, y, length = 1.5, turn = 0) {
  m.box('white', x, y - .03, z, length, .06, .11, turn, true); m.box('bright', x, y - .085, z, length - .06, .04, .04, turn, true);
}
/** Dog-leg stair with half landing; climbs towards -z then returns. */
export function dogleg(m, x, z, w, rise, {run = .28, steps = 9, rail = 'steel', tread = 'concrete', up = true} = {}) {
  const half = rise / 2, h = half / steps, depth = steps * run, fw = w / 2 - .08;
  const landing = Math.min(1.2, fw + .15);
  m.box(tread, x, half - .08, z - depth / 2 - landing / 2, w, .16, landing);
  for (const [side, base, dir] of [[-1, 0, -1], [1, half, 1]]) {
    if (side > 0 && !up) continue;
    const px = x + side * (fw / 2 + .06), z0 = z - dir * depth / 2;
    for (let i = 0; i < steps; i++) { const y = base + (i + 1) * h, pz = z0 + dir * (i + .5) * run; m.box(tread, px, y - h / 2 - .05, pz, fw, h + .1, run + .02); m.box('black', px, y + .003, pz - dir * (run / 2 - .03), fw, .008, .04); }
    const inner = x + side * .05, y1 = base + half;
    m.beam(rail, [inner, base + .95 + h, z0], [inner, y1 + .95, z0 + dir * depth], .05, .05);
    for (let i = 0; i <= 4; i++) { const t = i / 4; m.box(rail, inner, base + half * t + .5, z0 + dir * depth * t, .03, .95, .03); }
  }
}

export function toilets(m, x, z, w, d, stalls) {
  const cw = w / stalls;
  for (let i = 0; i < stalls; i++) {
    const px = x - w / 2 + cw * (i + .5);
    m.box('trimBlue', px - cw / 2, 1.05, z - d / 2 + .75, .03, 1.9, 1.4);
    m.box('trimBlue', px + cw * .14, 1.05, z - d / 2 + 1.45, cw * .66, 1.85, .03);
    m.soft('white', px, .22, z - d / 2 + .62, .36, .42, .5); m.soft('white', px, .62, z - d / 2 + .28, .4, .36, .2);
  }
  m.box('blackTop', x, .84, z + d / 2 - .32, w * .7, .05, .5);
  for (let i = 0; i < stalls - 1; i++) { const px = x + ((i + .5) / (stalls - 1) - .5) * w * .66; m.ball('white', px, .86, z + d / 2 - .32, .4, .12, .32); m.round('chrome', px, .97, z + d / 2 - .16, .03, .2); }
}
