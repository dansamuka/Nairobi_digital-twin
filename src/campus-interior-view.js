import * as THREE from 'three';
import { campusInteriors, interiorSources } from './campus-interior-data.js';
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
  const fill = new THREE.HemisphereLight(0xf5f5ff, 0xa29483, 2.1);
  const sun = new THREE.DirectionalLight(0xffead0, 2.2);
  sun.position.set(-30, 48, 25);
  const bounce = new THREE.DirectionalLight(0xd7e8ff, 1.15);
  bounce.position.set(35, 17, -22);
  scene.add(fill, sun, bounce);

  for (const [id, profile] of Object.entries(campusInteriors)) buildingSelect.append(option(profile.name, id));
  let building, floor, saved, opener;

  function aim() {
    const index = Number(viewSelect.value);
    const eye = index >= 0;
    floor.setEye(eye);
    controls.enableZoom = true;
    controls.minDistance = eye ? .9 : 7;
    controls.maxDistance = floor.width * 1.75;
    controls.maxPolarAngle = eye ? Math.PI * .61 : Math.PI * .49;
    if (eye) {
      const {position, target} = floor.views[index];
      camera.position.set(position[0] - floor.center.x, position[1], position[2] - floor.center.y);
      controls.target.set(target[0] - floor.center.x, target[1], target[2] - floor.center.y);
    } else {
      const w = floor.width;
      controls.target.set(0, .3, 0);
      camera.position.set(w * .32, w * .89, w * .52);
    }
    controls.update();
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

  function selectBuilding(id) {
    building = id;
    buildingSelect.value = id;
    const profile = campusInteriors[id];
    floorSelect.replaceChildren(...profile.levels.map(level => option(level.name, level.id)));
    floorSelect.value = profile.defaultLevel;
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
    open(id, button) {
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
      selectBuilding(id);
      back.focus();
    },
    draw() { renderer.setRenderTarget(null); renderer.render(scene, camera); },
  };
}
