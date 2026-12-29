// Distant Upper Hill skyline seen from the CBD. Simple shapes at recorded positions.
import * as THREE from 'three';
import { enhance } from './realism.js';

const H = {
  kicc: 105, times_tower: 140, parliament: 38, bunge_tower: 125,
  city_hall: 50, supreme_court: 30, teleposta: 120, kencom: 103,
  nyayo_house: 84, national_archives: 26, nairobi_station: 20,
  railway_museum: 16, holy_family: 68, im_bank_tower: 99,
  afya_centre: 70, harambee_house: 62, britam_tower: 200, uap_tower: 163,
  kenya_re_towers: 105, cic_pension_towers: 120
};

const COLORS = {
  concrete: 0xa99a86, pale: 0xc8bca9, stone: 0xb8a88f, dark: 0x343b3e,
  glass: 0x4c7580, blueGlass: 0x416b78, bronzeGlass: 0x786e61,
  roof: 0x555c5d, green: 0x78867c, warm: 0x9c8068
};

function std(color, roughness = 0.72, metalness = 0.04, emissive = 0x000000, emissiveIntensity = 0) {
  return enhance(new THREE.MeshStandardMaterial({ color, roughness, metalness, emissive, emissiveIntensity }), 'weather', { amount: .42 });
}
// Glazed walls get mullions, spandrels, varied panes and lit rooms at night from
// the shared facade shader. Panel spacing is illustrative.
function glass(color = COLORS.glass, radial = false) {
  return enhance(new THREE.MeshStandardMaterial({ color, roughness: 0.19, metalness: 0.12 }), 'facade', { curtain: true, radial });
}
// Masonry with punched windows for civic buildings that previously read as blank
// blocks. Window rhythm is illustrative; `top` keeps openings below the parapet.
function masonry(color, top) {
  return enhance(new THREE.MeshStandardMaterial({ color, roughness: .9 }), 'facade', { top });
}
function box(w, h, d, mat, y = h / 2) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.y = y; m.castShadow = true; m.receiveShadow = true; return m;
}
function cyl(r, h, mat, sides = 32, y = h / 2) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, sides), mat);
  m.position.y = y; m.castShadow = true; m.receiveShadow = true; return m;
}
function cone(r, h, mat, sides = 6, y = h / 2) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, sides), mat);
  m.position.y = y; m.castShadow = true; return m;
}
function addVerticalFins(group, w, h, d, count, material, frontZ) {
  for (let i = 0; i < count; i++) {
    const x = -w / 2 + (i + 0.5) * w / count;
    const fin = box(Math.max(0.45, w / count * 0.08), h, d, material);
    fin.position.x = x; fin.position.z = frontZ; group.add(fin);
  }
}
function addRoofDetails(group, footprint = 30, y = 60) {
  const tankMat = std(0x6f7470, 0.62, 0.08);
  const tank = cyl(Math.max(2.5, footprint * 0.08), 4, tankMat, 16, y + 2); tank.position.x = -footprint * 0.18; group.add(tank);
  const mech = box(footprint * 0.22, 4, footprint * 0.18, std(0x5d6362, 0.84), y + 2); mech.position.x = footprint * 0.18; group.add(mech);
  const mast = cyl(0.45, 9, std(0x484d4d, 0.4, 0.45), 10, y + 4.5); mast.position.z = footprint * 0.1; group.add(mast);
}
function windowBands(group, w, h, d, rows, mat, y0 = 0) {
  const bandH = Math.max(0.6, h / rows * 0.35);
  for (let i = 0; i < rows; i++) {
    const y = y0 + (i + 0.55) * h / rows;
    const f = box(w * 0.91, bandH, 0.35, mat, y); f.position.z = d / 2 + 0.22; group.add(f);
    const b = f.clone(); b.position.z = -d / 2 - 0.22; group.add(b);
  }
}
function emissiveWindows(group, w, h, d, cols, rows, y0 = 0) {
  const g = new THREE.Group();
  const mat = std(0x393c3d, 0.48, 0.06, 0xffcc78, 0);
  mat.userData.windowLightMaterial = true;
  const ww = w / cols * 0.48, wh = h / rows * 0.22;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if ((r * 5 + c * 3) % 7 === 0) continue;
    const x = -w / 2 + (c + 0.5) * w / cols;
    const y = y0 + (r + 0.55) * h / rows;
    const f = box(ww, wh, 0.15, mat, y); f.position.x = x; f.position.z = d / 2 + 0.25; g.add(f);
  }
  group.add(g); return g;
}
function createBritam() {
  // Britam Tower: a square-plan prism tapering from a wide base to a narrow two-sided ridge roof,
  // topped by a 60 m mast carrying three helical wind turbines — its documented, distinctive silhouette.
  const g = new THREE.Group(); const glassM = glass(0x2c3033); const frame = std(0x32373a, 0.4, 0.25);
  const bodyH = 122;
  const bodyGeo = new THREE.CylinderGeometry(14, 30, bodyH, 4, 1, false);
  const body = new THREE.Mesh(bodyGeo, glassM); body.position.y = bodyH / 2; body.rotation.y = Math.PI / 4; body.castShadow = true; g.add(body);
  const roofGeo = new THREE.CylinderGeometry(0.4, 14, 16, 4, 1, false);
  const roof = new THREE.Mesh(roofGeo, frame); roof.position.y = bodyH + 8; roof.rotation.y = Math.PI / 4; g.add(roof);
  for (let i = 0; i < 4; i++) {
    const a = i / 4 * Math.PI * 2 + Math.PI / 4; const fin = box(1.3, bodyH, 1.3, frame, bodyH / 2);
    fin.position.x = Math.cos(a) * 21.5; fin.position.z = Math.sin(a) * 21.5; g.add(fin);
  }
  const mastBase = bodyH + 16;
  const mast = cyl(0.9, 60, std(0x2b2e2f, 0.4, 0.5), 10, mastBase + 30); g.add(mast);
  for (let i = 0; i < 3; i++) {
    const turbine = cyl(0.32, 8, std(0xd9dcdd, 0.5, 0.3), 10, mastBase + 38 + i * 7);
    turbine.rotation.z = i * 0.7; g.add(turbine);
  }
  return g;
}
function createUap() {
  // UAP Tower: explicitly modeled on the Empire State Building — stepped setback massing,
  // a central vertical glass spine, and a slender crowning spire (Kenya's first rooftop helipad).
  const g = new THREE.Group(); const glassM = glass(0x537985); const fin = std(0x8f9999, 0.54, 0.12); const frame = std(0x445055, 0.4, 0.2);
  const tiers = [
    { w: 44, d: 34, h: 58 }, { w: 36, d: 28, h: 34 }, { w: 28, d: 22, h: 26 },
    { w: 20, d: 16, h: 15 }, { w: 12, d: 11, h: 9 }
  ];
  let y = 0;
  for (const t of tiers) {
    const cy = y + t.h / 2;
    g.add(box(t.w, t.h, t.d, glassM, cy));
    const count = Math.max(4, Math.round(t.w / 4.5));
    for (let i = 0; i < count; i++) {
      const fx = -t.w / 2 + (i + 0.5) * t.w / count;
      const finMesh = box(0.5, t.h, 0.55, fin, cy); finMesh.position.x = fx; finMesh.position.z = t.d / 2 + 0.25; g.add(finMesh);
    }
    y += t.h;
  }
  const spine = box(4.5, y - 6, 1.2, frame, (y - 6) / 2); spine.position.z = tiers[0].d / 2 + 0.7; g.add(spine);
  const helipad = cyl(6, 0.6, std(0xd9d3c4, 0.55), 32, y + 0.3); g.add(helipad);
  const mast = cyl(1.1, 12, frame, 10, y + 6); g.add(mast);
  emissiveWindows(g, 40, y - 10, 34, 8, 26, 4);
  addRoofDetails(g, 20, y); return g;
}
function createKenyaRe() {
  // Kenya Re Towers: round modernist/brutalist tower, vertical glazing fins, layered flared crown.
  const g = new THREE.Group(); const concrete = std(0x9a8f7c, 0.8); const win = glass(0x4d6b72, true); const fin = std(0x7d7263, 0.75, 0.06);
  const bodyH = H.kenya_re_towers - 14;
  g.add(cyl(17, bodyH, win, 40, bodyH / 2));
  const count = 28;
  for (let i = 0; i < count; i++) {
    const a = i / count * Math.PI * 2; const rib = box(0.7, bodyH, 1.1, fin, bodyH / 2);
    rib.position.set(Math.cos(a) * 17.1, bodyH / 2, Math.sin(a) * 17.1); rib.rotation.y = -a; g.add(rib);
  }
  const crown1 = new THREE.Mesh(new THREE.CylinderGeometry(21, 17, 6, 40), concrete); crown1.position.y = bodyH + 3; crown1.castShadow = true; g.add(crown1);
  const crown2 = new THREE.Mesh(new THREE.CylinderGeometry(15, 21, 5, 40), concrete); crown2.position.y = bodyH + 8.5; crown2.castShadow = true; g.add(crown2);
  const mast = cyl(0.6, 6, std(0x4a4a44, 0.4, 0.4), 8, bodyH + 14); g.add(mast);
  addRoofDetails(g, 18, bodyH + 11); return g;
}
function createCicPensionTowers() {
  // CIC Pension Towers: podium base, central glass core, twin tapering sculpted "wing" stacks, angular crystalline spire.
  const g = new THREE.Group(); const glassM = glass(0x3f5b66); const wingMat = std(0xcfd6d3, 0.42, 0.18);
  const podiumH = 20; const coreH = H.cic_pension_towers - podiumH - 14;
  g.add(box(60, podiumH, 50, masonry(0xb9c0bb, podiumH), podiumH / 2));
  g.add(box(20, coreH, 16, glassM, podiumH + coreH / 2));
  for (const side of [-1, 1]) {
    const segs = 6; let wy = podiumH;
    for (let i = 0; i < segs; i++) {
      const t = i / segs; const segH = coreH / segs;
      const w = 9 * (1 - t * 0.8); const d = 15 * (1 - t * 0.55);
      const seg = box(w, segH, d, wingMat, wy + segH / 2); seg.position.x = side * (10 + w / 2); g.add(seg);
      wy += segH;
    }
  }
  const spireH = 14; const spire = cone(6, spireH, std(0x9fb0ac, 0.35, 0.25), 4, podiumH + coreH + spireH / 2);
  spire.rotation.y = Math.PI / 4; g.add(spire);
  emissiveWindows(g, 18, coreH * 0.9, 16, 5, Math.max(6, Math.round(coreH / 6)), podiumH + 2);
  addRoofDetails(g, 20, podiumH + coreH); return g;
}
const builders = { britam_tower: createBritam, uap_tower: createUap, kenya_re_towers: createKenyaRe, cic_pension_towers: createCicPensionTowers };
/** Upper Hill lies beyond the mapped extract: these stand at recorded points, without mapped outlines. */
export function addUpperHill(parent, records) {
  const entries = [];
  for (const lm of records) {
    const build = builders[lm.id]; if (!build) continue;
    const model = build(); model.position.set(lm.local_x_m, 0, lm.local_z_m); model.name = lm.id; parent.add(model);
    model.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); model.updateMatrixWorld(true);
    entries.push({ lm, model, box: new THREE.Box3().setFromObject(model) });
  }
  return entries;
}
