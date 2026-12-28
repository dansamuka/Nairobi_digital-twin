import * as THREE from 'three';
import { createSkyKit } from './realism.js';

const LAT = -1.286389;
const LON = 36.817223;
const BASE_DATE = { year: 2026, month: 9, day: 5 };

function degToRad(v) { return v * Math.PI / 180; }
function radToDeg(v) { return v * 180 / Math.PI; }

function solarPosition(localHour) {
  const date = new Date(Date.UTC(BASE_DATE.year, BASE_DATE.month - 1, BASE_DATE.day, 0, 0, 0));
  const start = new Date(Date.UTC(BASE_DATE.year, 0, 0));
  const day = Math.floor((date - start) / 86400000);
  const gamma = (2 * Math.PI / 365) * (day - 1 + (localHour - 12) / 24);
  const eqtime = 229.18 * (0.000075 + 0.001868 * Math.cos(gamma) - 0.032077 * Math.sin(gamma) - 0.014615 * Math.cos(2 * gamma) - 0.040849 * Math.sin(2 * gamma));
  const decl = 0.006918 - 0.399912 * Math.cos(gamma) + 0.070257 * Math.sin(gamma) - 0.006758 * Math.cos(2 * gamma) + 0.000907 * Math.sin(2 * gamma) - 0.002697 * Math.cos(3 * gamma) + 0.00148 * Math.sin(3 * gamma);
  const timezone = 3;
  const timeOffset = eqtime + 4 * LON - 60 * timezone;
  const tst = localHour * 60 + timeOffset;
  const ha = degToRad(tst / 4 - 180);
  const lat = degToRad(LAT);
  const cosZenith = Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(ha);
  const zenith = Math.acos(THREE.MathUtils.clamp(cosZenith, -1, 1));
  const elevation = Math.PI / 2 - zenith;
  let az = Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(lat) - Math.tan(decl) * Math.cos(lat));
  az += Math.PI;
  return { azimuth: az, elevation, elevationDeg: radToDeg(elevation) };
}

function skyColorForHour(hour) {
  const day = Math.max(0, Math.sin(((hour - 6) / 12) * Math.PI));
  const dawn = Math.exp(-Math.pow((hour - 6.2) / 0.7, 2));
  const dusk = Math.exp(-Math.pow((hour - 18.2) / 0.7, 2));
  const night = 1 - Math.min(1, day * 1.6);
  const c = new THREE.Color(0x0a1424);
  c.lerp(new THREE.Color(0x8fb9d6), day);
  c.lerp(new THREE.Color(0xe5a06b), Math.min(0.52, dawn * 0.5 + dusk * 0.5));
  c.lerp(new THREE.Color(0x07111d), night * 0.72);
  return c;
}

export function createEnvironment(scene, renderer) {
  const kit = createSkyKit(renderer, scene), sky = kit.sky;

  const hemi = new THREE.HemisphereLight(0xf0efe9, 0x857257, 1.7);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d2, 3.1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 6000;
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.35;
  scene.add(sun, sun.target);

  const moon = new THREE.DirectionalLight(0x8aa6d9, 0.0);
  moon.position.set(1200, 1800, -900);
  scene.add(moon);
  const ambient = new THREE.AmbientLight(0xffffff, 0.12);
  scene.add(ambient);

  const sunDirection = new THREE.Vector3(0, 1, 0), focus = new THREE.Vector3(Infinity, 0, 0);
  let extent = 0, skyKey = '';
  // Keep shadow detail where the viewer is looking instead of stretching one map
  // over 3.6 km. Snap to a coarse grid so shadows do not crawl while orbiting.
  function follow(target, camera) {
    const wanted = THREE.MathUtils.clamp(camera.position.distanceTo(target) * 1.15, 260, 1800);
    const step = extent * .08;
    if (Math.abs(wanted / extent - 1) < .18 && Math.hypot(target.x - focus.x, target.z - focus.z) < step) return;
    extent = wanted; focus.set(target.x, 0, target.z);
    Object.assign(sun.shadow.camera, { left: -extent, right: extent, top: extent, bottom: -extent }); sun.shadow.camera.updateProjectionMatrix(); place();
  }
  function place() { const f = Number.isFinite(focus.x) ? focus : new THREE.Vector3(); sun.target.position.copy(f); sun.position.copy(f).addScaledVector(sunDirection, 3000); sun.target.updateMatrixWorld(); }
  const haze = new THREE.Color(0xb9c8d1);
  const state = { time: 9.5, weather: 'clear', phase: 3, night: false, sunElevation: 45 };

  function update({ time = state.time, weather = state.weather, phase = state.phase } = {}) {
    state.time = Number(time); state.weather = weather; state.phase = phase;
    const solar = solarPosition(state.time);
    state.sunElevation = solar.elevationDeg; state.night = solar.elevationDeg < -2;
    const radius = 3000;
    const y = Math.sin(solar.elevation) * radius;
    const horizontal = Math.cos(solar.elevation) * radius;
    const x = Math.sin(solar.azimuth) * horizontal;
    const z = -Math.cos(solar.azimuth) * horizontal;
    sunDirection.set(x, Math.max(80, y), z).normalize(); place();
    const daylight = THREE.MathUtils.clamp((solar.elevationDeg + 5) / 28, 0, 1);
    sun.intensity = phase >= 3 ? (weather === 'rain' ? .35 : weather === 'haze' ? .75 : 1) * 4.9 * THREE.MathUtils.smoothstep(solar.elevationDeg, -1, 14) : 2.6;
    moon.intensity = phase >= 6 ? (1 - daylight) * 0.8 : 0;
    hemi.intensity = phase >= 3 ? 0.14 + daylight * (weather === 'rain' ? 1.5 : 1.15) : 1.2;
    scene.environmentIntensity = state.night ? .12 : .16 + .18 * daylight;
    ambient.intensity = phase >= 6 && state.night ? 0.09 : 0.04;
    sun.color.set(state.time < 8 || state.time > 17 ? 0xffc78c : 0xffedcf);
    const background = skyColorForHour(state.time);
    if (weather === 'rain') background.lerp(new THREE.Color(0x59656c), 0.67);
    if (weather === 'haze') background.lerp(new THREE.Color(0xb7b1a2), 0.42);
    scene.background = background; sky.visible = solar.elevationDeg > -7;
    // Rebuilding sky reflections is only needed when the sky visibly changes.
    const key = [Math.round(state.time * 6), weather, phase >= 3].join('|');
    if (key !== skyKey) {
      skyKey = key;
      const direction = new THREE.Vector3(x, y, z).normalize();
      kit.uniforms.cloudCoverage.value = weather === 'rain' ? .92 : weather === 'haze' ? .3 : .46;
      const visible = sky.visible; sky.visible = true;
      const horizon = kit.update(direction, weather === 'haze' ? { turbidity: 9, rayleigh: 1.4, mie: .012 } : weather === 'rain' ? { turbidity: 10, rayleigh: .7, mie: .006, floorLevel: .2 } : { turbidity: 3, rayleigh: 1.4, mie: .003, floorLevel: .05 + .3 * daylight });
      sky.visible = visible; haze.copy(horizon && visible ? horizon : background);
    }
    scene.fog.color.copy(haze);
    scene.fog.density = weather === 'rain' ? 0.00046 : weather === 'haze' ? 0.00038 : 0.00016;
    renderer.toneMappingExposure = state.night ? 0.85 : THREE.MathUtils.lerp(.85, .55, daylight);
  }
  update();
  return { follow, sky, sun, moon, hemi, ambient, state, update, dispose() { kit.dispose(); } };
}
