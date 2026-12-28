// One search box for places in every view.
import { icons } from './earth-hud.js';

const fold = s => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9 ]+/g, ' ').trim();
/** Best matches first: name starts with the query, then a word does, then anywhere. */
export function matchPlaces(places, query, limit = 8) {
  const q = fold(query); if (!q) return []; const words = q.split(/\s+/);
  return places.map(p => { const n = fold([p.name, p.short, ...(p.also || [])].filter(Boolean).join(' ')); if (!words.every(w => n.includes(w))) return null; return { p, rank: n.startsWith(q) ? 0 : (' ' + n).includes(' ' + q) ? 1 : 2 }; })
    .filter(Boolean).sort((a, b) => a.rank - b.rank || a.p.name.length - b.p.name.length).slice(0, limit).map(x => x.p);
}
export function createSearch(host, { load, choose }) {
  const box = document.createElement('div'); box.className = 'place-search';
  box.innerHTML = `${icons.search}<input type="search" role="combobox" aria-expanded="false" aria-controls="place-results" aria-autocomplete="list" aria-label="Search places" placeholder="Search places" autocomplete="off" spellcheck="false"><ul id="place-results" role="listbox" hidden></ul>`;
  host.append(box); const input = box.querySelector('input'), list = box.querySelector('ul'); let places = [], found = [], current = 0;
  const close = () => { list.hidden = true; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); };
  function pick(i) { const p = found[i]; if (!p) return; close(); input.value = ''; input.blur(); choose(p); }
  function mark(i) { current = (i + found.length) % found.length; [...list.children].forEach((li, n) => li.setAttribute('aria-selected', String(n === current))); input.setAttribute('aria-activedescendant', 'place-' + current); list.children[current].scrollIntoView({ block: 'nearest' }); }
  function show() {
    found = matchPlaces(places, input.value); if (!input.value.trim()) { close(); return; }
    list.replaceChildren(...(found.length ? found.map((p, i) => { const li = document.createElement('li'), s = document.createElement('small'); li.id = 'place-' + i; li.setAttribute('role', 'option'); li.textContent = p.name; s.textContent = p.area; li.append(s); li.onpointerdown = e => e.preventDefault(); li.onclick = () => pick(i); return li; }) : [Object.assign(document.createElement('li'), { className: 'none', textContent: 'No place found' })]));
    list.hidden = false; input.setAttribute('aria-expanded', 'true'); if (found.length) mark(0);
  }
  input.addEventListener('focus', async () => { places = await load(); if (document.activeElement === input) show(); });
  input.addEventListener('input', show); input.addEventListener('blur', () => setTimeout(close, 120));
  input.addEventListener('keydown', e => {
    if (e.key === 'Escape') { close(); input.blur(); } else if (list.hidden || !found.length) return;
    else if (e.key === 'ArrowDown') { e.preventDefault(); mark(current + 1); } else if (e.key === 'ArrowUp') { e.preventDefault(); mark(current - 1); } else if (e.key === 'Enter') pick(current);
  });
  window.addEventListener('keydown', e => { if (e.key === '/' && !e.target.closest?.('input,select,textarea')) { e.preventDefault(); input.focus(); } });
}
