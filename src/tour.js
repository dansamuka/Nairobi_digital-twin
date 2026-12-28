export function createTour(sceneKit, presets, goToCamera, onState = () => {}) {
  let running = false; let index = 0; let elapsed = 0; const hold = 8;
  function start() { running = true; index = 0; elapsed = 0; goToCamera(index, true); onState(true, index); }
  function stop() { running = false; onState(false, index); }
  function toggle() { if (running) stop(); else start(); }
  function update(dt) { if (!running || !presets?.length) return; elapsed += dt; if (elapsed >= hold) { elapsed = 0; index = (index + 1) % presets.length; goToCamera(index, true); onState(true, index); } }
  return { start, stop, toggle, update, get running(){return running;} };
}
