import { SITE, FLOORS, PROJECTS } from './content.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function fillSite() {
  document.querySelectorAll('[data-site]').forEach((el) => { el.textContent = SITE[el.dataset.site] || ''; });
  document.title = `${SITE.name} — Portfolio`;
}

function extraHTML(f) {
  const e = f.extra || {};
  if (e.type === 'hint') return `<span class="hint-line">${esc(e.value)}</span>`;
  if (e.type === 'tags') return `<ul class="tags">${e.value.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`;
  if (e.type === 'projects') return `<ul class="rows">${e.value.map((id) => { const p = PROJECTS[id]; return `<li><button data-pj="${esc(id)}"><span class="k">${esc(p.kind)}</span><span class="t">${esc(p.title)}</span><span class="y">${esc(p.year)}</span></button></li>`; }).join('')}</ul>`;
  if (e.type === 'timeline') return `<ul class="tl">${e.value.map(([d, w, o]) => `<li><span class="d">${esc(d)}</span><span class="w">${esc(w)}<span class="o">${esc(o)}</span></span></li>`).join('')}</ul>`;
  if (e.type === 'goals') return `<ol class="goals">${e.value.map((g) => `<li>${esc(g)}</li>`).join('')}</ol>`;
  if (e.type === 'contact') return `<div class="contact">
      <a class="btn-brass" href="mailto:${esc(SITE.email)}">Escríbeme</a>
      <button class="chip" id="copy-mail">Copiar correo</button>
      <a class="chip" href="${esc(SITE.linkedin)}" target="_blank" rel="noopener">LinkedIn</a>
      <a class="chip" href="${esc(SITE.instagram)}" target="_blank" rel="noopener">Instagram</a>
      <p class="mail">${esc(SITE.email)}</p>
      <button class="link" id="go-down">Volver al vestíbulo</button>
    </div>`;
  return '';
}

// títulos con <br> y <em> definidos en content.js (texto propio, no de terceros)
const rich = (s) => esc(s).replace(/&lt;br&gt;/g, '<br>').replace(/&lt;(\/?)em&gt;/g, '<$1em>');

export function buildFloors(onGo) {
  const host = $('#floors');
  host.innerHTML = FLOORS.map((f, i) => `
    <section class="floor${f.id === 'azotea' ? ' big' : ''}" id="fl-${f.id}" aria-labelledby="h-${f.id}">
      <p class="eyebrow">${esc(f.eyebrow)}</p>
      <h2 id="h-${f.id}">${rich(f.title)}</h2>
      <p class="lead">${esc(f.text)}</p>
      <div class="extra">${extraHTML(f)}</div>
    </section>`).join('');
  const els = FLOORS.map((f) => $('#fl-' + f.id));
  // panel de botones (de arriba abajo, como en un ascensor)
  const panel = $('#panel');
  panel.innerHTML = FLOORS.map((f, i) => ({ f, i })).reverse().map(({ f, i }) => `<button class="fl" data-i="${i}" aria-label="Ir a ${esc(f.name)}">${esc(f.label)}<span class="tip">${esc(f.name)}</span></button>`).join('');
  panel.addEventListener('click', (e) => { const b = e.target.closest('.fl'); if (b) onGo(+b.dataset.i); });
  const btns = [...panel.querySelectorAll('.fl')].sort((a, b) => a.dataset.i - b.dataset.i);
  let cur = -2;
  return (idx) => {
    if (idx === cur) return;
    cur = idx;
    els.forEach((el, i) => el.classList.toggle('on', i === idx));
    btns.forEach((b, i) => { b.classList.toggle('on', i === idx); b.setAttribute('aria-current', i === idx ? 'true' : 'false'); });
    $('#ticker').classList.toggle('on', idx >= 0 && FLOORS[idx].id === 'mercados');
  };
}

export function buildTicker() {
  const items = [['DISCIPLINA', '▲'], ['CRITERIO', '▲'], ['CURIOSIDAD', '▲'], ['CREATIVIDAD', '▲'], ['CONSTANCIA', '▲'], ['AMBICIÓN', '▲ ∞'], ['MIEDO', '▼'], ['EXCUSAS', '▼ 0']];
  const one = items.map(([k, v]) => `<span><b>${k}</b><em${v.startsWith('▼') ? ' style="color:#e07a6a"' : ''}>${v}</em></span>`).join('');
  $('#ticker .tk-in').innerHTML = one + one;
}

// Indicador de aguja (como los de los ascensores antiguos)
export function buildDial(maxFloor) {
  const svg = $('#dial-svg');
  const R = 96;
  const ang = (n) => Math.PI + (n / maxFloor) * Math.PI;
  let s = `<path class="arc" d="M ${-R} 0 A ${R} ${R} 0 0 1 ${R} 0"/>`;
  for (let n = 0; n <= maxFloor; n += 3) {
    const a = ang(n), major = FLOORS.some((f) => Math.abs(f.n - n) < 1.5);
    const r1 = R - (major ? 9 : 5);
    s += `<line class="tick${major ? ' major' : ''}" x1="${(Math.cos(a) * R).toFixed(1)}" y1="${(Math.sin(a) * R).toFixed(1)}" x2="${(Math.cos(a) * r1).toFixed(1)}" y2="${(Math.sin(a) * r1).toFixed(1)}"/>`;
  }
  FLOORS.forEach((f, i) => {
    const a = ang(f.n), rr = R + 11;
    s += `<text data-i="${i}" x="${(Math.cos(a) * rr).toFixed(1)}" y="${(Math.sin(a) * rr).toFixed(1)}">${esc(f.label)}</text>`;
  });
  s += `<g id="needle"><line x1="0" y1="0" x2="${-(R - 14)}" y2="0"/><circle r="5"/></g>`;
  svg.innerHTML = s;
  const needle = $('#needle'), num = $('#floor-num'), name = $('#floor-name');
  const texts = [...svg.querySelectorAll('text')];
  let lastN = -1, lastI = -2;
  return (floorF, idx) => {
    needle.setAttribute('transform', `rotate(${((floorF / maxFloor) * 180).toFixed(2)})`);
    const n = Math.round(floorF);
    if (n !== lastN) { lastN = n; num.textContent = n === 0 ? 'L' : n >= maxFloor ? 'R' : String(n); }
    if (idx !== lastI) { lastI = idx; texts.forEach((t, i) => t.classList.toggle('on', i === idx)); name.textContent = idx >= 0 ? FLOORS[idx].name : 'Subiendo'; }
  };
}

export function makeProjectDialog(onOpen, onClose) {
  const d = $('#proj');
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pj]');
    if (!b) return;
    const p = PROJECTS[b.dataset.pj];
    $('#pj-kind').textContent = `${p.kind} · ${p.year}`;
    $('#pj-title').textContent = p.title;
    $('#pj-text').textContent = p.text;
    $('#pj-points').innerHTML = p.points.map((x) => `<li>${esc(x)}</li>`).join('');
    $('#pj-sample').hidden = !p.sample;
    onOpen(); d.showModal();
  });
  d.addEventListener('close', onClose);
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
}

// Sonido: «ding» de llegada y un leve zumbido mientras sube (sintetizados, sin archivos)
export function makeSound() {
  let ctx = null, on = false, hum = null, humGain = null;
  const ensure = () => {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    hum = ctx.createOscillator(); hum.type = 'sawtooth'; hum.frequency.value = 55;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 180;
    humGain = ctx.createGain(); humGain.gain.value = 0;
    hum.connect(lp); lp.connect(humGain); humGain.connect(ctx.destination); hum.start();
    return ctx;
  };
  return {
    get on() { return on; },
    toggle(v = !on) { on = v; if (on) { ensure(); ctx?.resume(); } else humGain && humGain.gain.setTargetAtTime(0, ctx.currentTime, 0.1); return on; },
    ding() {
      if (!on || !ensure()) return;
      const t = ctx.currentTime;
      [[1318.5, 0], [1046.5, 0.32]].forEach(([f, dt]) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0, t + dt); g.gain.linearRampToValueAtTime(0.16, t + dt + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dt + 1.6);
        o.connect(g); g.connect(ctx.destination); o.start(t + dt); o.stop(t + dt + 1.7);
      });
    },
    motion(speed) { if (on && humGain) humGain.gain.setTargetAtTime(Math.min(0.035, Math.abs(speed) * 0.0025), ctx.currentTime, 0.25); },
  };
}
