import * as THREE from 'three';
import { BARRIOS, PROJECTS } from './data.js';
import { toLatLon } from './geo.js';
import { camAt } from './timeline.js';

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const byHood = Object.fromEntries(BARRIOS.map(b => [b.id, b]));

// ---------------------------------------------------------------- capítulos
export function buildChapters() {
  const host = $('#chapters');
  host.insertAdjacentHTML('beforeend', BARRIOS.map(b => {
    const n = PROJECTS.filter(p => p.barrio === b.id).length;
    return `<section class="chapter" id="ch-${b.id}" data-range="${b.range}" style="--c:${b.accent}">
      <p class="eyebrow">${esc(b.hour)} · ${esc(b.coords)}</p>
      <h2>${esc(b.name)}</h2>
      <p>${esc(b.line)}</p>
      <span class="count">${n} proyectos en este barrio</span>
    </section>`;
  }).join(''));
  const list = [...host.querySelectorAll('.chapter')].map(el => ({ el, range: el.dataset.range.split(',').map(Number) }));
  return (p) => { for (const c of list) c.el.classList.toggle('on', p >= c.range[0] && p < c.range[1] - (c.el.id === 'ch-ts' ? 0.035 : 0)); };
}

// ---------------------------------------------------------------- minimapa
export function buildMap(onGo, outline) {
  const svg = $('#map');
  const R = (x, z) => [x, z];
  const isl = outline.map(([x, z]) => R(x, z));
  const P = new THREE.Vector3(), L = new THREE.Vector3();
  const route = [];
  for (let i = 0; i <= 240; i++) { camAt(i / 240, P, L); route.push(R(P.x, P.z)); }
  const pts = isl.filter(p => p[1] > -700).concat(route.slice(6));
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const size = Math.max(x1 - x0, y1 - y0) + 20;
  svg.setAttribute('viewBox', `${(x0 + x1) / 2 - size / 2} ${(y0 + y1) / 2 - size / 2} ${size} ${size}`);
  const d = (arr) => 'M' + arr.map(p => p.map(v => v.toFixed(1)).join(' ')).join('L');
  const stops = BARRIOS.map(b => { camAt(b.station, P, L); return R(L.x * 0.5 + P.x * 0.5, L.z * 0.5 + P.z * 0.5); });
  svg.innerHTML = `<path class="land" d="${d(isl)}Z"/>
    <path class="route" d="${d(route)}"/>
    <path class="done" id="map-done" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="1" d="${d(route)}"/>
    ${stops.map(s => `<circle class="stop" r="${size / 70}" cx="${s[0]}" cy="${s[1]}"/>`).join('')}
    <circle class="me" id="map-me" r="${size / 45}" cx="0" cy="0"/>`;
  const ol = $('#stops');
  ol.innerHTML = BARRIOS.map(b => `<li><button data-id="${b.id}">${esc(b.name)}</button></li>`).join('');
  ol.addEventListener('click', e => { const b = e.target.closest('button'); if (b) onGo(byHood[b.dataset.id]); });
  const done = $('#map-done'), me = $('#map-me'), btns = [...ol.querySelectorAll('button')];
  return (p, camPos) => {
    done.setAttribute('stroke-dashoffset', (1 - p).toFixed(4));
    const [x, y] = R(camPos.x, camPos.z);
    me.setAttribute('cx', x.toFixed(1)); me.setAttribute('cy', y.toFixed(1));
    const cur = currentHood(p);
    btns.forEach(b => b.setAttribute('aria-current', String(cur && b.dataset.id === cur.id)));
  };
}

export function currentHood(p) { return BARRIOS.find(b => p >= b.range[0] && p < b.range[1]) || null; }
export function nextHood(p) { return BARRIOS.find(b => b.range[0] > p) || null; }

// ---------------------------------------------------------------- HUD
export function makeHUD() {
  const clock = $('#clock'), hood = $('#hood'), coords = $('#coords');
  let lastMin = -1, lastHood = '', lastC = '';
  return (p, hour, camPos) => {
    const m = Math.floor(hour * 60);
    if (m !== lastMin) { lastMin = m; clock.textContent = `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; }
    const h = currentHood(p), n = nextHood(p);
    const label = p < 0.03 ? 'Bahía de Nueva York' : h ? h.name : n ? `Hacia ${n.name}` : 'Times Square';
    if (label !== lastHood) {
      lastHood = label; hood.textContent = label;
      document.documentElement.style.setProperty('--accent', (h || n || BARRIOS[4]).accent);
    }
    const [la, lo] = toLatLon(camPos.x, camPos.z);
    const c = `${la.toFixed(4)}° N · ${Math.abs(lo).toFixed(4)}° O`;
    if (c !== lastC) { lastC = c; coords.textContent = c; }
  };
}

// ---------------------------------------------------------------- pegatinas
export function makeStickers(topAt, openProject) {
  const host = $('#stickers');
  const items = PROJECTS.map((pj, i) => {
    const a = pj.anchor;
    const anchor = a.length === 3 ? new THREE.Vector3(...a) : new THREE.Vector3(a[0], topAt(a[0], a[1]) + 0.4, a[1]);
    const el = document.createElement('button');
    el.className = 'sticker';
    el.dataset.shape = pj.shape;
    el.setAttribute('aria-label', `${pj.title}, ${pj.kind}. Abrir proyecto`);
    el.innerHTML = `<span class="s" style="--c:${pj.color};--r:${(i % 2 ? 1 : -1) * (2 + (i * 37) % 5)}deg"><b>${esc(pj.title)}</b><small>${esc(pj.kind)} · ${pj.year}</small></span><i class="pin"></i>`;
    el.addEventListener('click', () => openProject(pj, anchor));
    host.appendChild(el);
    return { pj, el, s: el.firstElementChild, anchor, range: byHood[pj.barrio].range, x: -999, y: -999, on: false };
  });
  const v = new THREE.Vector3(), cs = new THREE.Vector3();
  const small = matchMedia('(max-width: 760px)');
  const fn = (camera, p, dt, mouse, reduced) => {
    const w = innerWidth, h = innerHeight;
    const vis = [];
    for (const it of items) {
      cs.copy(it.anchor).applyMatrix4(camera.matrixWorldInverse);
      v.copy(it.anchor).project(camera);
      const inRange = p > it.range[0] + 0.012 && p < it.range[1] - 0.012;
      const inView = cs.z < -2 && Math.abs(v.x) < 0.9 && v.y < 0.82 && v.y > -0.7;
      const on = inRange && inView;
      if (on !== it.on) {
        it.on = on; it.el.classList.toggle('on', on);
        if (on) { it.x = -999; it.bw = it.s.offsetWidth; it.bh = it.s.offsetHeight; }
      }
      if (!on) continue;
      const dist = -cs.z;
      const depth = Math.min(1, 30 / dist);
      it.k = Math.max(0.6, Math.min(small.matches ? 0.78 : 1.05, 45 / dist));
      it.tx = (v.x * 0.5 + 0.5) * w + (reduced ? 0 : mouse.x * 10 * depth);
      it.ty = (-v.y * 0.5 + 0.5) * h + (reduced ? 0 : mouse.y * 6 * depth);
      it.lift = 0;
      vis.push(it);
    }
    // evita que dos pegatinas se pisen: la más alejada sube
    vis.sort((a, b) => b.ty - a.ty);
    for (let i = 1; i < vis.length; i++) for (let j = 0; j < i; j++) {
      const a = vis[i], b = vis[j];
      const ax = a.tx, ay = a.ty - a.lift - 26, bx = b.tx, by = b.ty - b.lift - 26;
      const ow = (a.bw * a.k + b.bw * b.k) / 2 + 8, oh = (a.bh * a.k + b.bh * b.k) / 2 + 8;
      const dx = Math.abs(ax - bx), dyc = Math.abs((ay - a.bh * a.k / 2) - (by - b.bh * b.k / 2));
      if (dx < ow && dyc < oh) a.lift += oh - dyc;
    }
    for (const it of vis) {
      const ty = it.ty - it.lift;
      if (it.x === -999 || reduced) { it.x = it.tx; it.y = ty; it.l = it.lift; }
      else { const k = 1 - Math.exp(-dt * 14); it.x += (it.tx - it.x) * k; it.y += (ty - it.y) * k; it.l += (it.lift - it.l) * k; }
      it.s.style.setProperty('--k', it.k.toFixed(3));
      it.el.style.setProperty('--pin', (26 + it.l).toFixed(1) + 'px');
      it.el.style.transform = `translate3d(${it.x.toFixed(1)}px, ${it.y.toFixed(1)}px, 0) translate(-50%, calc(-100% - 26px))`;
    }
  };
  fn.items = items;
  return fn;
}

// ---------------------------------------------------------------- diálogos
export function makeDialogs(onOpen, onClose, onGo) {
  const pjD = $('#project'), lsD = $('#lista');
  for (const d of [pjD, lsD]) {
    d.setAttribute('data-lenis-prevent', '');
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); });
    d.addEventListener('close', onClose);
  }
  const openProject = (pj) => {
    const b = byHood[pj.barrio];
    $('#pj-cover').style.background = `linear-gradient(160deg, ${pj.color} 0%, ${b.accent} 55%, #15131a 140%)`;
    $('#pj-cover').innerHTML = `<b>${esc(pj.title)}</b>`;
    $('#pj-meta').textContent = `${pj.kind} · ${b.name}`;
    $('#pj-title').textContent = pj.title;
    $('#pj-text').textContent = pj.text;
    $('#pj-role').textContent = pj.role;
    $('#pj-year').textContent = pj.year;
    $('#pj-hood').textContent = `${b.name}, ${b.hour}`;
    if (lsD.open) lsD.close();
    onOpen();
    pjD.showModal();
  };
  $('#ls-body').innerHTML = BARRIOS.map(b => `<div class="ls-hood"><h3>${esc(b.name)} <small>${esc(b.hour)}</small></h3><ul>${
    PROJECTS.filter(p => p.barrio === b.id).map(p => `<li><button data-pj="${p.id}">${esc(p.title)} <span>${esc(p.kind)} · ${p.year}</span></button></li>`).join('')
  }</ul></div>`).join('');
  $('#ls-body').addEventListener('click', e => {
    const bt = e.target.closest('[data-pj]');
    if (bt) { const pj = PROJECTS.find(p => p.id === bt.dataset.pj); openProject(pj); }
  });
  const openList = () => { onOpen(); lsD.showModal(); };
  return { openProject, openList, anyOpen: () => pjD.open || lsD.open };
}
