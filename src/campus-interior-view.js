import * as THREE from 'three';
import { campusInteriors, interiorSources } from './campus-interior-data.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildInteriorFloor } from './campus-interior-mesh.js';

const option = (label, value) => new Option(label, value);

export function createInteriorView(host, camera, controls, renderer, {onEnter, onExit, redraw}) {
  const panel = host.querySelector('.campus-interior');
  const buildingSelect = panel.querySelector('[name="interior-building"]');
  const floorSelect = panel.querySelector('[name="interior-floor"]');
  const viewSelect = panel.querySelector('[name="interior-view"]');
  const back = panel.querySelector('.interior-back');
  const sourceList = panel.querySelector('.campus-links');
  const detail = panel.querySelector('.interior-detail');
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x253038);
  const fill = new THREE.HemisphereLight(0xf7f6ff, 0xb3a694, 1.25);
  const sun = new THREE.DirectionalLight(0xfff0dc, 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -.0004;
  sun.shadow.normalBias = .03;
  sun.shadow.radius = 4;
  const bounce = new THREE.DirectionalLight(0xd7e8ff, .55);
  bounce.position.set(35, 17, -22);
  scene.add(fill, sun, sun.target, bounce);

  /** Soft room reflections for polished floors, glass and metal. Built once, on first use. */
  function reflections() {
    if (scene.environment) return;
    const generator = new THREE.PMREMGenerator(renderer), studio = new RoomEnvironment();
    scene.environment = generator.fromScene(studio, .04).texture;
    scene.environmentIntensity = .42;
    studio.dispose();
    generator.dispose();
  }

  /** Overhead at eye level, so furniture sits on its own shadow; raking light over a cutaway. */
  function light(eye) {
    const reach = eye ? 26 : floor.width * .56, focus = eye ? controls.target.clone().lerp(camera.position, .45).setY(0) : new THREE.Vector3();
    sun.target.position.copy(focus);
    sun.position.copy(focus).add(eye ? new THREE.Vector3(-5, 40, 7) : new THREE.Vector3(-26, 46, 24));
    Object.assign(sun.shadow.camera, {left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 130});
    sun.shadow.camera.updateProjectionMatrix();
    sun.intensity = eye ? 1.55 : 2.1;
    fill.intensity = eye ? 1.05 : 1.1;
    fill.groundColor.set(eye ? 0xe6ddd0 : 0xb3a694);
    scene.background.set(eye ? 0xc4d6e4 : 0x253038);
    renderer.shadowMap.needsUpdate = true;
  }

  for (const [id, profile] of Object.entries(campusInteriors)) buildingSelect.append(option(profile.name, id));
  let building, floor, saved, opener;

  function aim() {
    const index = Number(viewSelect.value);
    const eye = index >= 0;
    floor.setEye(eye);
    controls.enableZoom = true;
    controls.minDistance = eye ? .9 : 7;
    controls.maxDistance = Math.max(floor.width * 1.75, 60);
    controls.maxPolarAngle = eye ? Math.PI * .61 : Math.PI * .49;
    if (eye) {
      const {position, target} = floor.views[index];
      camera.position.set(position[0] - floor.center.x, position[1], position[2] - floor.center.y);
      controls.target.set(target[0] - floor.center.x, target[1], target[2] - floor.center.y);
    } else {
      // Look down squarely from the front, far enough back to show the whole floor beside the panel.
      const {x, y} = floor.size, reach = Math.max(x / 1.12, y * 1.42) + 5, side = camera.aspect > 1 ? -x * .1 : 0;
      controls.target.set(side, .3, y * .03);
      camera.position.set(side + reach * .1, reach * .83, reach * .54);
    }
    controls.update();
    light(eye);
    redraw();
  }

  function selectFloor() {
    const level = campusInteriors[building].levels.find(entry => entry.id === floorSelect.value);
    const previous = floor;
    floor = buildInteriorFloor(building, level);
    if (previous) { scene.remove(previous.object); previous.dispose(); }
    scene.add(floor.object);
    viewSelect.replaceChildren(option('Floor cutaway', '-1'), ...floor.views.map(({name}, index) => option(name, index)));
    detail.textContent = level.detail;
    const references = new Set([...level.references, ...campusInteriors[building].references]);
    const links = Array.from(references, key => {
      const [label, url] = interiorSources[key];
      const link = document.createElement('a');
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = label;
      return link;
    });
    sourceList.replaceChildren(...links);
    aim();
  }

  function selectBuilding(id, start) {
    building = id;
    buildingSelect.value = id;
    const profile = campusInteriors[id];
    floorSelect.replaceChildren(...profile.levels.map(level => option(level.name, level.id)));
    floorSelect.value = start || profile.defaultLevel;
    selectFloor();
  }

  function close() {
    if (!saved) return;
    scene.remove(floor.object);
    floor.dispose();
    floor = null;
    building = null;
    const {position, target, near, far, exposure, minDistance, maxDistance, maxPolarAngle} = saved;
    saved = null;
    controls.minDistance = minDistance;
    controls.maxDistance = maxDistance;
    controls.maxPolarAngle = maxPolarAngle;
    camera.position.copy(position);
    controls.target.copy(target);
    camera.near = near;
    camera.far = far;
    camera.updateProjectionMatrix();
    renderer.toneMappingExposure = exposure;
    controls.update();
    panel.hidden = true;
    host.classList.remove('interior-open');
    renderer.shadowMap.needsUpdate = true;
    onExit();
    opener?.focus();
    opener = null;
  }

  back.onclick = close;
  floorSelect.onchange = selectFloor;
  viewSelect.onchange = aim;
  buildingSelect.onchange = () => selectBuilding(buildingSelect.value);
  host.addEventListener('keydown', event => {
    if (saved && event.key === 'Escape' && event.target.tagName !== 'SELECT') close();
  });

  return {
    get active() { return Boolean(saved); },
    open(id, button, start) {
      if (saved) return;
      opener = button;
      saved = {
        position: camera.position.clone(), target: controls.target.clone(), near: camera.near, far: camera.far,
        exposure: renderer.toneMappingExposure, minDistance: controls.minDistance, maxDistance: controls.maxDistance,
        maxPolarAngle: controls.maxPolarAngle,
      };
      onEnter();
      camera.near = .06;
      camera.far = 350;
      camera.updateProjectionMatrix();
      renderer.toneMappingExposure = .89;
      host.classList.add('interior-open');
      panel.hidden = false;
      reflections();
      selectBuilding(id, start);
      back.focus();
    },
    draw() { renderer.setRenderTarget(null); renderer.render(scene, camera); },
  };
}
