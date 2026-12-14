// Planos aéreos reales de Manhattan (secuencias de fotogramas en public/film/{d,m}/<id>/).
// Fuente: vídeos 4K de «the Dronalist» en Wikimedia Commons, licencia CC BY 3.0.
const M = matchMedia('(max-width: 760px)').matches;
const W = M ? 540 : 1280, H = M ? 960 : 720;
const n = { niebla: 88 };
export const SHOTS = ['niebla', 'amanecer', 'fidi', 'les', 'wv', 'chelsea', 'ts', 'noche']
  .map((id) => ({ id, frames: n[id] || 64, w: W, h: H }));
export const CREDITS = '<a href="https://commons.wikimedia.org/wiki/User:The_Dronalist" target="_blank" rel="noopener">the Dronalist</a> · <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener">CC BY 3.0</a> · Wikimedia Commons';
