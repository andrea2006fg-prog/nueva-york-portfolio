// ─────────────────────────────────────────────────────────────
//  CONTENIDO DEL PORTFOLIO. Todo el texto de la web está aquí.
// ─────────────────────────────────────────────────────────────

export const SITE = {
  name: 'Andrea Fuentes',
  email: '',            // ← tu correo profesional (si está vacío, no se muestra)
  linkedin: '',         // ← URL de tu perfil de LinkedIn
  location: 'Barcelona, Spain',
  sign: 'Always curious. Always building.',
};

export const HOME = {
  title: ['ME DIJERON', 'QUE ELIGIERA.'],
  text: 'Siempre he sentido curiosidad por explorar diferentes formas de pensar, crear y entender el mundo. Nunca he querido limitarme a una única disciplina cuando lo que realmente me mueve es descubrir todo lo que puedo hacer con ellas.',
  answer: ['Yo elegí explorar', 'todas esas posibilidades.'],
};

export const ABOUT = {
  kicker: 'About me',
  title: 'I was never interested in choosing just one side.',
  text: [
    'Me apasiona la creatividad, pero también descubrir qué hay detrás de una buena idea. Me interesa la comunicación, pero también los datos que permiten entender su impacto.',
    'Mi formación en Publicidad y Relaciones Públicas me ha permitido explorar desde la dirección creativa y el storytelling hasta la investigación de mercados, la estrategia y el análisis de datos.',
  ],
  quote: 'No entiendo la creatividad y el pensamiento analítico como caminos opuestos, sino como herramientas que se complementan.',
};

export const WHY = {
  kicker: '¿Por qué Nueva York?',
  title: ['Ambición, diversidad,', 'creatividad, movimiento.'],
  text: 'Una ciudad en la que conviven mundos completamente diferentes, donde cada barrio tiene su propia identidad. Cada estación representa una parte diferente de mi manera de pensar. No es solamente un recorrido por mis proyectos: es un recorrido por mis diferentes intereses.',
};

// Las cinco estaciones, de sur a norte de Manhattan.
export const STATIONS = [
  {
    n: '01', id: 'fidi', name: 'Financial District', area: 'Research, Data & Investment', time: '08:10',
    lead: 'Detrás de cada decisión hay información que analizar, preguntas que responder y oportunidades que identificar.',
    text: 'Mi lado más analítico: la curiosidad por entender el comportamiento de los mercados, interpretar información y transformar datos en conocimiento.',
    now: { label: 'Ahora', role: 'Real Estate Analyst Intern', org: 'Kech Development' },
    projects: [
      { kind: 'Job Simulation', title: 'Bank of America', sub: 'Investment Banking' },
      { kind: 'Job Simulation', title: 'Fidelity International', sub: 'Investment Management' },
      { kind: 'Certificación', title: 'HarvardX', sub: 'Data Science: Probability' },
      { kind: 'Investigación', title: 'Investigación estadística I' },
      { kind: 'Investigación', title: 'Investigación estadística II' },
    ],
  },
  {
    n: '02', id: 'les', name: 'Lower East Side', area: 'Experimental Creativity & Visual Culture', time: '11:30',
    lead: 'Un espacio para experimentar, cuestionar los formatos tradicionales y explorar nuevas maneras de comunicar.',
    text: 'Aquí la creatividad se convierte en una herramienta para abordar temas sociales, culturales y medioambientales desde perspectivas diferentes.',
    projects: [
      { kind: 'Campaña', title: 'Funko Pop', sub: 'La crisis medioambiental' },
    ],
  },
  {
    n: '03', id: 'wv', name: 'West Village', area: 'Storytelling, Communication & Experiences', time: '15:20',
    lead: 'Las mejores ideas no solo se comunican: se viven, se recuerdan y generan conexiones.',
    text: 'Proyectos en los que la narrativa, la experiencia y la comunicación se convierten en el centro de la propuesta.',
    projects: [
      { kind: 'Experiencia', title: 'El Sueño de Marie', sub: 'Experiencia gastronómica con vídeo' },
      { kind: 'Evento', title: 'Horóscopo Donettes', sub: 'Lanzamiento de los nuevos Donettes' },
      { kind: 'Campaña', title: 'Cáritas', sub: 'Fomentar donaciones' },
    ],
  },
  {
    n: '04', id: 'chelsea', name: 'Chelsea', area: 'Branding, Campaigns & Creative Strategy', time: '18:50',
    lead: 'Las marcas no son solamente productos o servicios. Son identidades, percepciones e historias que conectan con las personas.',
    text: 'Construcción de marcas, desarrollo de campañas y creación de conceptos estratégicos y creativos.',
    projects: [
      { kind: 'Campaña', title: 'TOUS', sub: 'Verano con María Pombo' },
      { kind: 'Notoriedad', title: 'Doctor I', sub: 'Campaña de notoriedad de marca' },
      { kind: 'Campaña', title: 'Demiurg', sub: 'Cerveza de invierno' },
      { kind: 'Branding', title: 'NØISE', sub: 'Creación y desarrollo de marca' },
      { kind: 'Influencers', title: 'Mantequerías Pirenaicas', sub: 'Influencer marketing' },
    ],
  },
  {
    n: '05', id: 'ts', name: 'Times Square', area: 'Visual Arts & Audiovisual Production', time: '22:40',
    lead: 'La comunicación también se construye a través de imágenes, movimiento y narrativa visual.',
    text: 'Fotografía y producción audiovisual: la capacidad de las imágenes para transmitir ideas, construir universos y captar la atención.',
    projects: [
      { kind: 'Brief publicitario', title: 'Nutella I' },
      { kind: 'Brief publicitario', title: 'Nutella II' },
      { kind: 'Gráfica', title: 'Cartel Erasmus', sub: 'Propuesta gráfica' },
    ],
  },
];

export const NEXT = {
  kicker: "What's next?",
  title: ['Still', 'exploring.'],
  text: 'Me interesan los entornos internacionales, los retos que exigen pensar de manera diferente y los equipos de personas curiosas, ambiciosas y con ganas de construir. Especialmente: estrategia, consultoría, marketing, comunicación y análisis de datos.',
  open: "I'm always open to new ideas, challenges and opportunities.",
  connect: "Let's connect.",
  ask: '¿Tienes una idea, un proyecto o una oportunidad? Me encantará escucharte.',
};
