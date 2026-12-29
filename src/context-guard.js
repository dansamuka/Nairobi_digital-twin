// Phones may take the graphics context away, for instance while the app is in the
// background. Three.js uploads its meshes again by itself; `redraw` must renew what lived
// only on the graphics card, such as the sky's reflections and the shadow map.
export function guardContext(canvas, viewport, redraw, { wait = 8000 } = {}) {
  const note = document.createElement('div'), text = document.createElement('p'), button = document.createElement('button');
  let timer = 0;
  note.className = 'context-note glass-panel'; note.setAttribute('role', 'status'); note.hidden = true;
  button.type = 'button'; button.className = 'primary-button'; button.textContent = 'Reload'; button.onclick = () => location.reload();
  note.append(text, button); viewport.append(note);
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault(); text.textContent = 'Restoring the 3D view…'; button.hidden = true; note.hidden = false;
    clearTimeout(timer); timer = setTimeout(() => { text.textContent = 'The 3D view could not be restored.'; button.hidden = false; }, wait);
  });
  // After Three.js has set its own state up again.
  canvas.addEventListener('webglcontextrestored', () => { clearTimeout(timer); note.hidden = true; setTimeout(redraw, 0); });
}
