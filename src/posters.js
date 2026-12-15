// Obras generadas para la galería: carteles tipográficos + "arte de datos".
// (Se sustituirán por las piezas reales de cada proyecto cuando las tengamos.)
import * as THREE from 'three';

const SERIF = '"Cormorant Garamond", serif', SANS = '"Inter Tight", sans-serif';

function rng(seed) { let s = seed * 9301 + 49297; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }

const MOTIFS = {
  candles(g, w, h, c, r) { // velas de mercado
    let y = h * 0.42; g.lineWidth = 3;
    for (let i = 0; i < 34; i++) {
      const x = 80 + i * ((w - 160) / 34), o = y, cl = y + (r() - 0.56) * 60; y = cl;
      const hi = Math.min(o, cl) - r() * 30, lo = Math.max(o, cl) + r() * 30;
      g.strokeStyle = c; g.globalAlpha = 0.85; g.beginPath(); g.moveTo(x + 6, hi); g.lineTo(x + 6, lo); g.stroke();
      g.fillStyle = c; g.globalAlpha = cl < o ? 0.95 : 0.35; g.fillRect(x, Math.min(o, cl), 12, Math.max(3, Math.abs(cl - o)));
    }
    g.globalAlpha = 1;
  },
  bars(g, w, h, c, r) { // asignación de cartera
    const cols = [c, 'rgba(233,225,207,.55)', 'rgba(233,225,207,.25)'];
    for (let i = 0; i < 9; i++) {
      let y = h * 0.62; const x = 90 + i * 92;
      for (let k = 0; k < 3; k++) { const hh = 40 + r() * 120; g.fillStyle = cols[k]; g.fillRect(x, y - hh, 60, hh - 4); y -= hh; }
    }
  },
  bell(g, w, h, c) { // distribuciones de probabilidad
    g.lineWidth = 3;
    [[0.5, 0.13, 1], [0.42, 0.08, 0.7], [0.62, 0.2, 0.45]].forEach(([m, s, a]) => {
      g.strokeStyle = c; g.globalAlpha = a; g.beginPath();
      for (let i = 0; i <= 200; i++) { const t = i / 200, x = 80 + t * (w - 160), y = h * 0.6 - Math.exp(-((t - m) ** 2) / (2 * s * s)) * h * 0.38; i ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.stroke();
    });
    g.globalAlpha = 0.5; g.fillStyle = c;
    for (let i = 0; i < 40; i++) g.fillRect(80 + i * ((w - 160) / 40), h * 0.6 + 14, 2, 14);
    g.globalAlpha = 1;
  },
  scatter(g, w, h, c, r) { // dispersión + regresión
    for (let i = 0; i < 160; i++) {
      const t = r(), x = 90 + t * (w - 180), y = h * 0.62 - t * h * 0.36 + (r() - 0.5) * 140;
      g.fillStyle = c; g.globalAlpha = 0.25 + r() * 0.6; g.beginPath(); g.arc(x, y, 3 + r() * 6, 0, 7); g.fill();
    }
    g.globalAlpha = 1; g.strokeStyle = c; g.lineWidth = 4; g.beginPath(); g.moveTo(80, h * 0.62); g.lineTo(w - 80, h * 0.26); g.stroke();
  },
  hist(g, w, h, c, r) { // histograma
    for (let i = 0; i < 22; i++) {
      const t = i / 21, hh = (Math.exp(-((t - 0.45) ** 2) / 0.04) * 0.8 + r() * 0.2) * h * 0.38;
      g.fillStyle = c; g.globalAlpha = 0.35 + 0.65 * (hh / (h * 0.38)); g.fillRect(90 + i * ((w - 180) / 22), h * 0.62 - hh, (w - 180) / 22 - 8, hh);
    }
    g.globalAlpha = 1;
  },
};

export const FIDI_ART = [
  { bg: '#13233c', fg: '#efe6d6', ac: '#e3b979', motif: 'candles' },
  { bg: '#1e3a2e', fg: '#ece4d2', ac: '#d9c79b', motif: 'bars' },
  { bg: '#efe7da', fg: '#1d1a17', ac: '#8e1b1b', motif: 'bell' },
  { bg: '#d8c9b2', fg: '#1d1a17', ac: '#1d1a17', motif: 'scatter' },
  { bg: '#1b1816', fg: '#efe6d6', ac: '#e3683a', motif: 'hist' },
];

export function posterTexture(p, k, style, station) { const t = new THREE.CanvasTexture(posterCanvas(p, k, style, station)); t.colorSpace = THREE.SRGBColorSpace; return t; }
export function posterCanvas(p, k, style, station) {
  const w = 1000, h = 1300, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d'), r = rng(k + 3);
  g.fillStyle = style.bg; g.fillRect(0, 0, w, h);
  // grano de papel
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '0,0,0'},${r() * 0.05})`; g.fillRect(r() * w, r() * h, 2, 2); }
  MOTIFS[style.motif](g, w, h, style.ac, r);
  g.fillStyle = style.fg;
  g.font = `500 22px ${SANS}`; g.letterSpacing = '6px';
  g.fillText(p.kind.toUpperCase(), 80, 100);
  g.textAlign = 'right'; g.fillText(`${station.n} — ${String(k + 1).padStart(2, '0')}`, w - 80, 100); g.textAlign = 'left';
  g.fillRect(80, 125, w - 160, 2);
  g.letterSpacing = '0px';
  // título
  let size = 128; g.font = `300 ${size}px ${SERIF}`;
  const words = p.title.split(' '), lines = []; let line = '';
  words.forEach((wd) => { const t = line ? `${line} ${wd}` : wd; if (g.measureText(t).width > w - 160 && line) { lines.push(line); line = wd; } else line = t; });
  lines.push(line);
  const base = h - 150 - (p.sub ? 60 : 0);
  lines.reverse().forEach((l, i) => g.fillText(l, 76, base - i * size * 0.95));
  if (p.sub) { g.font = `300 34px ${SANS}`; g.globalAlpha = 0.8; g.fillText(p.sub, 80, h - 110); g.globalAlpha = 1; }
  g.font = `400 20px ${SANS}`; g.letterSpacing = '5px'; g.globalAlpha = 0.6; g.fillText('ANDREA FUENTES · NEW YORK', 80, h - 60);
  return cv;
}

export function labelTexture(lines) { const t = new THREE.CanvasTexture(labelCanvas(lines)); t.colorSpace = THREE.SRGBColorSpace; return t; }
export function labelCanvas(lines) {
  const w = 640, h = 340, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d');
  g.fillStyle = '#f7f4ee'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#1d1a17';
  g.font = `400 54px ${SERIF}`; g.fillText(lines[0], 40, 90);
  g.font = `400 24px ${SANS}`; g.fillStyle = '#6f655b';
  lines.slice(1).forEach((l, i) => g.fillText(l, 40, 150 + i * 40));
  return cv;
}

export function wallTitleTexture(n, name, area) { const t = new THREE.CanvasTexture(wallTitleCanvas(n, name, area)); t.colorSpace = THREE.SRGBColorSpace; return t; }
export function wallTitleCanvas(n, name, area) {
  const w = 2400, h = 700, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d'); g.fillStyle = '#26221e'; g.textAlign = 'center';
  g.font = `400 40px ${SANS}`; g.letterSpacing = '18px'; g.fillText(`SALA ${n}`, w / 2, 110);
  g.letterSpacing = '0px'; g.font = `300 300px ${SERIF}`; g.fillText(name, w / 2, 420);
  g.font = `400 38px ${SANS}`; g.letterSpacing = '12px'; g.fillStyle = '#7a6f64'; g.fillText(area.toUpperCase(), w / 2, 540);
  return cv;
}
