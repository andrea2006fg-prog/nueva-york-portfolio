// Contenido editable del portfolio.
// Los proyectos son de ejemplo: sustitúyelos por los tuyos (título, texto, año, enlaces).

export const SITE = {
  name: 'Nueva York',
  author: 'Tu Nombre',
  role: 'Diseño · Dirección de arte · 3D',
  email: 'hola@tuestudio.com',
};

// p = tramo del recorrido (0–1) en el que el barrio está "en escena".
export const BARRIOS = [
  {
    id: 'fidi', name: 'Distrito Financiero', hour: '06:51', range: [0.085, 0.27], station: 0.17,
    coords: '40.7075° N · 74.0113° O', accent: '#e8a27c',
    line: 'Donde empieza todo. La primera luz toca el acero antes que la calle.',
  },
  {
    id: 'les', name: 'Lower East Side', hour: '10:53', range: [0.325, 0.45], station: 0.39,
    coords: '40.7150° N · 73.9843° O', accent: '#c9563f',
    line: 'Ladrillo, escaleras de incendios y oficio. El barrio que enseñó a la ciudad a reinventarse.',
  },
  {
    id: 'wv', name: 'West Village', hour: '15:07', range: [0.505, 0.625], station: 0.565,
    coords: '40.7358° N · 74.0036° O', accent: '#7f9a62',
    line: 'Calles que ignoran la cuadrícula. Árboles, portales y tiempo lento.',
  },
  {
    id: 'chelsea', name: 'Chelsea', hour: '18:57', range: [0.655, 0.765], station: 0.70,
    coords: '40.7465° N · 74.0014° O', accent: '#ff8c4a',
    line: 'Galerías, una vía de tren convertida en jardín y el sol cayendo sobre el Hudson.',
  },
  {
    id: 'ts', name: 'Times Square', hour: '21:56', range: [0.94, 1.01], station: 0.995,
    coords: '40.7580° N · 73.9855° O', accent: '#ff3d7f',
    line: 'La noche no apaga nada. Aquí cada fachada es una pantalla.',
  },
];

// anchor: [x, z] o [x, y, z]; si falta y se coloca sobre la azotea más cercana.
export const PROJECTS = [
  { id: 'ledger', barrio: 'fidi', title: 'Ledger', kind: 'Identidad visual', year: 2025, anchor: [3, -4], shape: 'round', color: '#e8a27c',
    text: 'Sistema de identidad para una plataforma de inversión: tipografía propia, retícula modular y un lenguaje gráfico basado en las líneas de cotización.',
    role: 'Dirección de arte, tipografía' },
  { id: 'ticker', barrio: 'fidi', title: 'Ticker', kind: 'Visualización de datos', year: 2024, anchor: [-12, -48], shape: 'tag', color: '#f1e6d6',
    text: 'Visualización interactiva de dos siglos de mercados. Cada barra es un día; cada color, una crisis o una euforia.',
    role: 'Diseño de información, desarrollo' },
  { id: 'tenement', barrio: 'les', title: 'Tenement', kind: 'Revista editorial', year: 2025, anchor: [198, -118], shape: 'rect', color: '#c9563f',
    text: 'Revista independiente sobre oficios del barrio. Fotografía analógica, maquetación a dos columnas y portadas serigrafiadas.',
    role: 'Diseño editorial' },
  { id: 'delancey', barrio: 'les', title: 'Delancey Night', kind: 'Cartelería', year: 2024, anchor: [222, -128], shape: 'circle', color: '#f3d36b',
    text: 'Serie de carteles para un mercado nocturno. Tipografía de rótulo pintado a mano y tintas fluorescentes.',
    role: 'Ilustración, tipografía' },
  { id: 'bleecker', barrio: 'wv', title: 'Disco Bleecker', kind: 'Packaging', year: 2023, anchor: [74, -300], shape: 'circle', color: '#7f9a62',
    text: 'Fundas para una reedición de vinilos de jazz. Cada portada traduce la estructura rítmica del disco a una composición geométrica.',
    role: 'Dirección de arte, packaging' },
  { id: 'jane', barrio: 'wv', title: 'Jane St.', kind: 'Web y e‑commerce', year: 2025, anchor: [44, -316], shape: 'tag', color: '#efe7da',
    text: 'Tienda online para un obrador de barrio: fotografía cenital, pedidos por franja horaria y una interfaz que huele a pan.',
    role: 'UX/UI, desarrollo front' },
  { id: 'galeria', barrio: 'chelsea', title: 'Galería Doce', kind: 'Exposición', year: 2024, anchor: [46, -458], shape: 'rect', color: '#ff8c4a',
    text: 'Dirección de arte para una exposición de arquitectura: señalética, catálogo y piezas de sala impresas a gran formato.',
    role: 'Dirección de arte, espacio' },
  { id: 'highline', barrio: 'chelsea', title: 'A pie', kind: 'App de recorrido', year: 2025, anchor: [54, 1.6, -414], shape: 'round', color: '#cfe0b3',
    text: 'Aplicación de paseo sonoro por un parque elevado: mapa vivo, capítulos geolocalizados y modo sin pantalla.',
    role: 'Producto, interacción' },
  { id: 'neon', barrio: 'ts', title: 'Neón', kind: 'Campaña en pantallas', year: 2025, anchor: [214.6, 7, -556], shape: 'tag', color: '#ff3d7f',
    text: 'Campaña para pantallas urbanas de gran formato: animaciones de 15 segundos diseñadas para leerse a 40 metros.',
    role: 'Motion, dirección creativa' },
  { id: 'broadway', barrio: 'ts', title: 'Temporada', kind: 'Motion para teatro', year: 2024, anchor: [219.8, 11, -552], shape: 'circle', color: '#5ee6ff',
    text: 'Títulos animados y piezas para redes de una temporada teatral. Un sistema de tipos que cambia de peso con la música.',
    role: 'Motion graphics' },
];
