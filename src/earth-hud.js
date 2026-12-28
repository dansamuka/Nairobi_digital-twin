// On-screen navigation buttons, position readout, side panels, labels and help.
import { Vector3 } from 'three';

const svg = body => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
export const icons = {
  places: svg('<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>'),
  layers: svg('<path d="M12 4 3.5 8.5 12 13l8.5-4.500z"/><path d="m3.5 13 8.5 4.5 8.5-4.5"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'), minus: svg('<path d="M5 12h14"/>'), help: svg('<path d="M9.2 9a2.9 2.9 0 1 1 4.2 2.600c-.9.5-1.4 1-1.4 2.1"/><path d="M12 17.500v.01"/>'),
  home: svg('<path d="m4 11.5 8-7 8 7"/><path d="M6.5 10v9h11v-9"/>'), search: svg('<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>'),
  compass: '<svg viewBox="0 0 40 40" width="38" height="38" aria-hidden="true"><path d="M20 5 25 20H15z" fill="#ef6a54"/><path d="M20 35 15 20h10z" fill="#e8eef0"/></svg>'
};
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };
const narrow = () => matchMedia('(max-width: 780px)').matches;

/** A round distance for a scale bar no wider than `limit` metres. */
export function niceLength(limit) { const base = 10 ** Math.floor(Math.log10(limit)); return base * ([5, 2, 1].find(n => n * base <= limit) || 1); }
export const formatLength = m => m >= 1000 ? `${+(m / 1000).toFixed(m < 10000 ? 1 : 0)} km` : `${m < 10 ? +m.toFixed(1) : Math.round(m)} m`;
export const formatPosition = ({ lat, lon }) => `${Math.abs(lat).toFixed(5)}° ${lat < 0 ? 'S' : 'N'}  ${Math.abs(lon).toFixed(5)}° ${lon < 0 ? 'W' : 'E'}`;

/** Buttons and readout for one view. `home` is called to return to the opening view. */
export function createEarthHud(shell, viewport, controls, { home, unproject }) {
  const nav = document.createElement('div'); nav.className = 'earth-nav'; nav.setAttribute('role', 'group'); nav.setAttribute('aria-label', 'Map navigation');
  nav.innerHTML = `<button type="button" class="nav-compass" aria-label="Turn north up" title="North up (N)">${icons.compass}<span>N</span></button>
    <button type="button" class="nav-tilt" title="Look straight down (U)">2D</button>
    <div class="nav-zoom"><button type="button" data-zoom="in" aria-label="Zoom in" title="Zoom in (+)">${icons.plus}</button><button type="button" data-zoom="out" aria-label="Zoom out" title="Zoom out (−)">${icons.minus}</button></div>
    <button type="button" class="nav-home" aria-label="Back to the opening view" title="Opening view (R)">${icons.home}</button>
    <button type="button" class="nav-help" aria-label="How to move around" title="How to move around">${icons.help}</button>`;
  const read = document.createElement('div'); read.className = 'earth-readout'; read.innerHTML = '<span class="scale-bar"><i></i><b></b></span><span class="eye"></span><span class="position"></span>';
  const help = document.createElement('section'); help.className = 'earth-help glass-panel'; help.hidden = true; help.setAttribute('aria-label', 'How to move around');
  help.innerHTML = `<h2>Move around</h2>
    <dl class="for-mouse"><dt>Drag</dt><dd>Move across the ground</dd><dt>Scroll</dt><dd>Zoom to the pointer</dd><dt>Right-drag or Ctrl-drag</dt><dd>Turn and tilt</dd><dt>Double-click</dt><dd>Zoom in on a spot</dd><dt>Arrow keys or W A S D</dt><dd>Fly. Hold Shift to turn and tilt</dd></dl>
    <dl class="for-touch"><dt>One finger</dt><dd>Move across the ground</dd><dt>Pinch</dt><dd>Zoom</dd><dt>Twist two fingers</dt><dd>Turn</dd><dt>Two fingers up or down</dt><dd>Tilt</dd><dt>Double-tap</dt><dd>Zoom in on a spot</dd></dl>
    <button type="button" class="primary-button">Got it</button>`;
  shell.append(nav, read, help);
  const $ = q => nav.querySelector(q), needle = $('.nav-compass svg'), tilt = $('.nav-tilt');
  const flat = () => controls.tilt < 12;
  $('.nav-compass').onclick = () => controls.northUp(); tilt.onclick = () => flat() ? controls.oblique() : controls.topDown();
  $('[data-zoom=in]').onclick = () => controls.zoomBy(.55); $('[data-zoom=out]').onclick = () => controls.zoomBy(1.8);
  $('.nav-home').onclick = home; controls.addEventListener('home', home);
  const showHelp = on => { help.hidden = !on; if (on) help.querySelector('button').focus({ preventScroll: true }); else store.set('ndt-help', '1'); };
  $('.nav-help').onclick = () => showHelp(help.hidden); help.querySelector('button').onclick = () => { showHelp(false); $('.nav-help').focus(); };
  shell.addEventListener('keydown', e => { if (e.key === 'Escape' && !help.hidden) showHelp(false); });
  if (!store.get('ndt-help')) help.hidden = false;
  controls.addEventListener('start', () => { if (!help.hidden) showHelp(false); });

  const at = new Vector3(); let queued = false;
  function refresh() {
    queued = false; const h = controls.heading; needle.style.transform = `rotate(${-h}deg)`;
    tilt.textContent = flat() ? '3D' : '2D'; tilt.title = flat() ? 'Tilt the view' : 'Look straight down (U)'; tilt.setAttribute('aria-label', tilt.title);
    const w = viewport.clientWidth, height = viewport.clientHeight; if (!w || !height) return;
    controls.pick(...controls._centre(), at); const d = at.distanceTo(controls.camera.position), perPixel = 2 * d * Math.tan(controls.camera.fov * Math.PI / 360) / height, bar = niceLength(perPixel * 110);
    read.querySelector('i').style.width = `${bar / perPixel}px`; read.querySelector('b').textContent = formatLength(bar);
    read.querySelector('.eye').textContent = `Height ${formatLength(controls.camera.position.y)}`; read.querySelector('.position').textContent = formatPosition(unproject(at.x, at.z));
  }
  controls.addEventListener('change', () => { if (!queued) { queued = true; requestAnimationFrame(refresh); } });
  return { refresh };
}

/** Side panels on a computer, bottom sheets on a phone. */
export function createPanels(shell, onLayout = () => {}) {
  const panels = { places: shell.querySelector('.phase-panel'), layers: shell.querySelector('.control-panel') }, buttons = {};
  const bar = shell.querySelector('.top-actions');
  function show(name, open) {
    panels[name].classList.toggle('open', open); buttons[name].setAttribute('aria-expanded', String(open)); shell.classList.toggle('show-' + name, open);
    if (open && narrow()) show(name === 'places' ? 'layers' : 'places', false); onLayout();
  }
  for (const [name, label] of [['layers', 'Layers'], ['places', 'Places']]) {
    const b = buttons[name] = document.createElement('button'); b.type = 'button'; b.className = 'primary-button panel-toggle'; b.innerHTML = `${icons[name]}<span>${label}</span>`;
    b.onclick = () => show(name, !panels[name].classList.contains('open')); bar.prepend(b);
    const x = document.createElement('button'); x.type = 'button'; x.className = 'panel-close'; x.setAttribute('aria-label', 'Close ' + label.toLowerCase()); x.textContent = '×'; x.onclick = () => { show(name, false); b.focus(); }; panels[name].prepend(x);
  }
  // On a phone, choosing a place should reveal it.
  panels.places.addEventListener('click', e => { if (e.target.closest('.camera-button') && narrow()) show('places', false); });
  show('layers', false); show('places', window.innerWidth >= 1100);
  return { show };
}

const point = new Vector3();
/** Place labels in order of importance, hiding any that would overlap another label or a panel. */
export function layoutLabels(labels, { camera, viewport, shell, visible }) {
  const w = viewport.clientWidth, h = viewport.clientHeight, taken = [], room = Math.max(8, Math.round(w * h / 21000)); let shown = 0;
  const base = viewport.getBoundingClientRect();
  if (visible) for (const p of shell.querySelectorAll('.glass-panel,.earth-nav,.earth-readout,.top-actions')) { const r = p.getBoundingClientRect(); if (r.width) taken.push({ l: r.left - base.left, r: r.right - base.left, t: r.top - base.top, b: r.bottom - base.top }); }
  for (const l of labels) {
    let show = visible && l.show !== false && shown < room;
    if (show) { point.set(l.x, l.y, l.z).project(camera); show = point.z > -1 && point.z < 1 && Math.abs(point.x) < .99 && Math.abs(point.y) < .99; }
    if (show) {
      if (l.el.hidden) l.el.hidden = false; if (l.at !== w) { l.at = w; l.w = l.el.offsetWidth / 2; l.h = l.el.offsetHeight / 2; }
      const x = (point.x + 1) * w / 2, y = (1 - point.y) * h / 2, box = { l: x - l.w, r: x + l.w, t: y - l.h, b: y + l.h };
      if (taken.some(q => box.l < q.r + 6 && box.r > q.l - 6 && box.t < q.b + 5 && box.b > q.t - 5)) show = false;
      else { taken.push(box); shown++; l.el.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`; }
    }
    if (l.el.hidden === show) l.el.hidden = !show;
  }
}
