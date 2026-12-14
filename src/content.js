// ─────────────────────────────────────────────────────────────
//  CONTENIDO DEL PORTFOLIO. Todo el texto de la web está aquí.
// ─────────────────────────────────────────────────────────────

export const SITE = {
  name: 'Andrea Fuentes',
  email: '',            // ← tu correo profesional
  linkedin: '',         // ← tu perfil de LinkedIn
  location: 'Barcelona, Spain',
  sign: 'Always curious. Always building.',
};

// Las cinco estaciones de la línea (de sur a norte de Manhattan).
// lat/lon reales: se usan para dibujar el plano de la línea.
export const STATIONS = [
  { n: '01', id: 'fidi', name: 'Financial District', short: 'FiDi', area: 'Research, Data & Investment', lat: 40.7069, lon: -74.0113, time: '07:30' },
  { n: '02', id: 'les', name: 'Lower East Side', short: 'LES', area: 'Experimental Creativity & Visual Culture', lat: 40.7150, lon: -73.9843, time: '11:00' },
  { n: '03', id: 'wv', name: 'West Village', short: 'West Village', area: 'Storytelling, Communication & Experiences', lat: 40.7358, lon: -74.0036, time: '15:00' },
  { n: '04', id: 'chelsea', name: 'Chelsea', short: 'Chelsea', area: 'Branding, Campaigns & Creative Strategy', lat: 40.7465, lon: -74.0014, time: '18:40' },
  { n: '05', id: 'ts', name: 'Times Square', short: 'Times Sq', area: 'Visual Arts & Audiovisual Production', lat: 40.7580, lon: -73.9855, time: '22:15' },
];

// Escenas de la pantalla de prueba.
// img = foto en public/img · focus = punto hacia el que vuela la cámara
// z0 = encuadre inicial · cloud = nubes (1 = cubierto) · dim = oscurecer la foto
export const SCENES = [
  { id: 'inicio', type: 'hero', img: 'ciudad', focus: [0.55, 0.5], z0: 1.0, cloud: 1, dim: 0 },
  { id: 'eleccion', type: 'statement', img: 'ciudad', focus: [0.57, 0.5], z0: 1.12, cloud: 0, dim: 0.08 },
  { id: 'linea', type: 'map', img: 'ciudad', focus: [0.55, 0.52], z0: 1.3, cloud: 0, dim: 0.72 },
  { id: 'fidi', type: 'station', station: 0, img: 'fidi', focus: [0.5, 0.4], z0: 1.04, cloud: 0, dim: 0 },
];

export const HOME = {
  title: ['ME DIJERON', 'QUE ELIGIERA.'],
  text: 'Siempre he sentido curiosidad por explorar diferentes formas de pensar, crear y entender el mundo. Nunca he querido limitarme a una única disciplina cuando lo que realmente me mueve es descubrir todo lo que puedo hacer con ellas.',
  answer: ['Yo elegí explorar', 'todas esas posibilidades.'],
};

export const LINE = {
  kicker: 'The journey',
  title: ['Cinco estaciones.', 'Una misma mente.'],
  text: 'Cada estación representa una parte diferente de mi manera de pensar, trabajar y entender el mundo profesional. No es solamente un recorrido por mis proyectos. Es un recorrido por mis diferentes intereses.',
};

export const FIDI = {
  lead: 'Detrás de cada decisión hay información que analizar, preguntas que responder y oportunidades que identificar.',
  text: 'Mi interés por la estrategia también me ha llevado a explorar el análisis de datos, la investigación estadística y el mundo financiero. Esta estación representa mi lado más analítico: la curiosidad por entender el comportamiento de los mercados, interpretar información y transformar datos en conocimiento.',
  now: { role: 'Real Estate Analyst Intern', org: 'Kech Development', label: 'Ahora' },
  projects: [
    { id: 'est1', kind: 'Investigación', title: 'Investigación estadística I', text: '', points: [] },
    { id: 'est2', kind: 'Investigación', title: 'Investigación estadística II', text: '', points: [] },
    { id: 'bofa', kind: 'Job Simulation', title: 'Bank of America', sub: 'Investment Banking', text: '', points: [] },
    { id: 'fidelity', kind: 'Job Simulation', title: 'Fidelity International', sub: 'Investment Management', text: '', points: [] },
    { id: 'harvardx', kind: 'Certificación', title: 'HarvardX', sub: 'Data Science: Probability', text: '', points: [] },
  ],
};
