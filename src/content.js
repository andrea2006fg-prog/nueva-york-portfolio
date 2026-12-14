// ─────────────────────────────────────────────────────────────
//  TODO TU CONTENIDO ESTÁ AQUÍ. Cambia nombre, textos, proyectos y enlaces.
//  Lo marcado como «ejemplo» es contenido de muestra: sustitúyelo por el tuyo.
// ─────────────────────────────────────────────────────────────

export const SITE = {
  name: 'Tu Nombre',
  role: 'Finanzas · Inversión · Dirección creativa',
  city: 'Nueva York',
  email: 'hola@tunombre.com',
  linkedin: 'https://www.linkedin.com/',
  instagram: 'https://www.instagram.com/',
};

// n = número de planta. yaw/pitch = hacia dónde mira la cámara (grados). sun = altura del sol (grados).
export const FLOORS = [
  {
    id: 'lobby', n: 0, label: 'L', name: 'Vestíbulo', yaw: 0, pitch: 3.5, sun: 1.6,
    eyebrow: 'Planta baja · 19:58',
    title: 'Todo empieza<br>a pie de calle.',
    text: 'Finanzas con mirada de autora. Números para decidir, criterio para crear y la ambición de llegar arriba del todo.',
    extra: { type: 'hint', value: 'Desliza para subir' },
  },
  {
    id: 'mercados', n: 12, label: '12', name: 'Mercados', yaw: -4, pitch: 0.5, sun: 0.2,
    eyebrow: 'Planta 12 · Mercados',
    title: 'Leo los mercados<br><em>como otros leen novelas.</em>',
    text: 'Análisis financiero, modelización y valoración de empresas. Me interesa entender por qué se mueve el precio, no solo cuánto.',
    extra: { type: 'tags', value: ['Análisis financiero', 'Modelos DCF', 'Valoración', 'Renta variable', 'Macro', 'Excel · Python'] },
  },
  {
    id: 'inversion', n: 27, label: '27', name: 'Inversión', yaw: 6, pitch: -2, sun: -1.8,
    eyebrow: 'Planta 27 · Tesis de inversión',
    title: 'Convicción,<br><em>con los números delante.</em>',
    text: 'Proyectos en los que he defendido una idea de principio a fin: datos, riesgos y una recomendación clara.',
    extra: { type: 'projects', value: ['tesis-lujo', 'dcf', 'cartera'] },
  },
  {
    id: 'trayectoria', n: 45, label: '45', name: 'Trayectoria', yaw: -8, pitch: -4, sun: -4,
    eyebrow: 'Planta 45 · Trayectoria',
    title: 'Cada planta<br><em>se ha ganado.</em>',
    text: 'Formación y experiencia, de abajo arriba.',
    extra: { type: 'timeline', value: [
      ['2024 — hoy', 'Grado en Finanzas y Contabilidad', 'Universidad · ejemplo'],
      ['2025', 'Prácticas en banca de inversión', 'Entidad · ejemplo'],
      ['2023', 'Club de inversión universitario', 'Analista · ejemplo'],
      ['Idiomas', 'Español · Inglés · Francés', 'ejemplo'],
    ] },
  },
  {
    id: 'estudio', n: 66, label: '66', name: 'Estudio', yaw: -14, pitch: -3, sun: -6.5,
    eyebrow: 'Planta 66 · Estudio creativo',
    title: 'La parte de mí<br><em>que no cabe en un Excel.</em>',
    text: 'Dirección de arte, fotografía y diseño editorial. La estética también es una forma de pensar.',
    extra: { type: 'projects', value: ['editorial', 'foto', 'marca'] },
  },
  {
    id: 'atico', n: 88, label: '88', name: 'Ático', yaw: 3, pitch: -9, sun: -10,
    eyebrow: 'Planta 88 · Metas',
    title: 'No vine a mirar<br><em>la ciudad desde abajo.</em>',
    text: 'Lo que voy a construir en los próximos años.',
    extra: { type: 'goals', value: ['Liderar operaciones que muevan mercados', 'Fundar mi propia firma', 'Unir capital y creatividad', 'Vivir aquí. Arriba.'] },
  },
  {
    id: 'azotea', n: 102, label: 'R', name: 'Azotea', yaw: 12, pitch: -6, sun: -15,
    eyebrow: 'Azotea · 23:47',
    title: 'Lo quiero todo.',
    text: 'Y no pido permiso. Si buscas a alguien que suba contigo, hablemos.',
    extra: { type: 'contact' },
  },
];

export const PROJECTS = {
  'tesis-lujo': { kind: 'Tesis de inversión', title: 'El lujo no entra en crisis', year: '2025', sample: true,
    text: 'Análisis del sector del lujo europeo: poder de precio, márgenes y riesgos de concentración en Asia. Recomendación final con escenarios.',
    points: ['Comparativa de 6 compañías cotizadas', 'Escenarios base, alcista y bajista', 'Presentación ante comité'] },
  dcf: { kind: 'Valoración', title: 'Modelo DCF completo', year: '2024', sample: true,
    text: 'Valoración por descuento de flujos de una empresa industrial, con análisis de sensibilidad del WACC y del crecimiento a perpetuidad.',
    points: ['Modelo en Excel de tres estados', 'Sensibilidades y múltiplos comparables', 'Informe de 12 páginas'] },
  cartera: { kind: 'Gestión de carteras', title: 'Cartera simulada', year: '2024', sample: true,
    text: 'Construcción y seguimiento de una cartera ficticia durante un semestre: asignación de activos, rebalanceo y control del riesgo.',
    points: ['Diversificación por factores', 'Informe mensual de seguimiento', 'Lecciones aprendidas'] },
  editorial: { kind: 'Diseño editorial', title: 'Revista «Capital»', year: '2025', sample: true,
    text: 'Concepto y maquetación de una revista sobre finanzas con estética de moda: tipografía, fotografía y ritmo de lectura.',
    points: ['Dirección de arte', 'Maquetación de 24 páginas', 'Identidad visual'] },
  foto: { kind: 'Fotografía', title: 'Ciudad de noche', year: '2024', sample: true,
    text: 'Serie fotográfica sobre la ciudad a la hora azul: arquitectura, luz artificial y silencio.',
    points: ['12 fotografías', 'Edición y secuencia', 'Exposición online'] },
  marca: { kind: 'Identidad de marca', title: 'Marca personal', year: '2025', sample: true,
    text: 'Sistema visual propio: logotipo, paleta y tono de voz para redes y presentaciones profesionales.',
    points: ['Logotipo y monograma', 'Plantillas', 'Guía de estilo'] },
};
