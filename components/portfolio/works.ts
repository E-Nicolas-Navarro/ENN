// Project content for the "Selected work" grid. One entry per project, both
// languages side by side so neither can drift. Sources and attribution limits
// for each case live in docs/content-brief.md.
export type Language = 'en' | 'es';
type Text = Record<Language, string>;
type Media = { src: string; alt: Text; credit?: string };
type Article = { title: string; url: string; label?: Text };

type Entry = {
  id: 'kinetic' | 'frutal' | 'basement' | 'ship' | 'until' | 'daylight' | 'nextjs-conf' | 'bview';
  name: string;
  /** Kind of work; rendered as "kind / year". */
  kind: Text;
  /** Missing years are still to be confirmed by Nico. */
  year?: string;
  /** Project context: what it is and who made it. */
  description: Text;
  /** Nico's own contribution. */
  note?: Text;
  /** How it was done. */
  process?: Text;
  image?: Media;
  article?: Article;
  video?: { src: string; poster: string; label: Text };
  breakdown?: Text;
};

export const works: Entry[] = [
  {
    id: 'kinetic', name: 'Kinetic Rush', year: '2024',
    kind: { en: 'Personal', es: 'Personal' },
    description: {
      en: 'Made for Kinetic Rush, Pwnisher’s 3D community challenge. The run-cycle animation was provided; the environment, lighting and render are mine: out of the lab, down the corridor and into the street.',
      es: 'Hecho para Kinetic Rush, el challenge 3D comunitario de Pwnisher. La animación del run cycle era la provista; el entorno, la iluminación y el render son míos: sale del laboratorio, cruza el pasillo y termina en la calle.',
    },
    video: {
      src: '/work/kinetic-rush.mp4', poster: '/work/kinetic-rush.jpg',
      label: {
        en: 'Kinetic Rush: a character chases a small walking box robot through a lab and out into the street.',
        es: 'Kinetic Rush: un personaje persigue a un pequeño robot caja con patas por un laboratorio hasta salir a la calle.',
      },
    },
  },
  {
    id: 'frutal', name: 'Destino Frutal', year: '2024',
    kind: { en: 'Short film', es: 'Cortometraje' },
    description: {
      en: 'Animated short made in Blender together with Franco Camargo. I modeled, built many of the materials and shared part of the direction. Full credits at the end of the film.',
      es: 'Corto animado hecho en Blender junto a Franco Camargo. Modelé, desarrollé muchos de los materiales y participé en parte de la dirección. Créditos completos al final del corto.',
    },
    breakdown: { en: 'Truck breakdown: modeling and materials', es: 'Breakdown de la camioneta: modelado y materiales' },
  },
  {
    id: 'basement', name: 'basement.studio',
    kind: { en: '3D environment', es: 'Entorno 3D' },
    description: {
      en: 'We recreated our Mar del Plata office as an interactive 3D space for the web, drawing on the low-poly look of PS2 games.',
      es: 'Recreamos nuestra oficina de Mar del Plata como un espacio 3D interactivo para la web, con la estética low-poly de los juegos de PS2.',
    },
    note: {
      en: 'I worked on modeling and optimizing the environment. I laid out custom UVs, reviewed texel density, grouped materials into atlases and baked the lighting into lightmaps.',
      es: 'Trabajé en el modelado y la optimización del entorno. Hice UV a medida, revisé la densidad de texels, agrupé materiales en atlas y horneé la iluminación en lightmaps.',
    },
    process: {
      en: 'Lightmaps and ambient occlusion let us keep soft shadows without recalculating them every frame. We compressed textures with KTX2 and geometry with Draco to reduce the download size.',
      es: 'Con los lightmaps y la oclusión ambiental conservamos las sombras suaves sin tener que recalcularlas en cada cuadro. Comprimimos las texturas en KTX2 y la geometría con Draco para reducir el peso de la escena.',
    },
    image: {
      src: '/work/basement-home.webp',
      alt: {
        en: 'The basement.studio homepage with the navigation above the 3D office, staircase, arcade cabinet and screens.',
        es: 'Portada de basement.studio con el menú sobre la oficina 3D, la escalera, la máquina de arcade y las pantallas.',
      },
    },
    article: { title: 'New Digital HQ', url: 'https://basement.studio/post/new-digital-hq-pt-1' },
  },
  {
    id: 'ship', name: 'Vercel Ship 2025', year: '2025',
    kind: { en: 'Shader & render', es: 'Shader y render' },
    description: {
      en: 'Our team at basement.studio made the animated short that opened Vercel’s conference in New York.',
      es: 'Con el equipo de basement.studio hicimos el corto que abrió la conferencia de Vercel en Nueva York.',
    },
    note: {
      en: 'I worked on the 3D environments and built the shader for the final sequence in Blender. I combined position masks and procedural noise to turn objects into liquid-black silhouettes.',
      es: 'Trabajé en los entornos 3D y creé el shader de la secuencia final en Blender. Combiné máscaras de posición y ruido procedural para transformar los objetos en siluetas de líquido negro.',
    },
    process: {
      en: 'I managed the EXR handoff to post-production. I separated direct light, indirect light, reflections and volumetrics into individual channels so the team could adjust each pass without re-rendering.',
      es: 'Organicé la entrega de los pases de render en EXR para posproducción. Separé la luz directa, la luz indirecta, los reflejos y la volumetría por canal para que el equipo pudiera ajustar cada pase sin volver a renderizar.',
    },
    image: {
      src: '/work/vercel-ship-office.webp',
      alt: {
        en: 'Black liquid spreads across the office ceiling and floor as three people sit at their desks.',
        es: 'El líquido negro avanza por el techo y el piso de la oficina mientras tres personas siguen en sus escritorios.',
      },
    },
    article: { title: 'Behind the Ship', url: 'https://basement.studio/post/behind-the-ship' },
  },
  {
    id: 'until', name: 'Until',
    kind: { en: 'Particles', es: 'Partículas' },
    description: {
      en: 'We loaded 65,536 particles for Until’s homepage hero using three 256 × 256 pixel textures.',
      es: 'Para la portada de Until cargamos 65.536 partículas con tres texturas de 256 × 256 píxeles.',
    },
    note: {
      en: 'I built a point cloud on the surface of a 3D mesh. I placed more points in detailed areas and sampled the color at each point.',
      es: 'Creé una nube de puntos sobre la superficie de una malla 3D. Distribuí más puntos en las zonas de mayor detalle y capturé el color de cada uno.',
    },
    process: {
      en: 'I used one pixel per particle in each texture. I stored the color in the first and split the XYZ coordinates across the other two for greater precision.',
      es: 'Usé un píxel por partícula en cada textura. Guardé el color en la primera y repartí las coordenadas XYZ entre las otras dos para ganar precisión.',
    },
    image: {
      src: '/work/until.webp',
      alt: {
        en: 'A point cloud forms an overhead view of two people on a blue blanket on the grass.',
        es: 'Una nube de puntos forma la imagen de dos personas sobre una manta azul en el pasto.',
      },
    },
    article: { title: 'Until: Giving Cryopreservation Its True Identity', url: 'https://basement.studio/post/until-giving-cryopreservation-its-true-identity' },
  },
  {
    id: 'daylight', name: 'Daylight',
    kind: { en: 'Rendering', es: 'Render' },
    description: {
      en: 'For the DC-1 launch, our team at basement.studio showed what a day with the tablet looks like, from morning to night.',
      es: 'Para el lanzamiento de la DC-1, en basement.studio mostramos cómo es un día con la tablet, desde la mañana hasta la noche.',
    },
    note: {
      en: 'I prepared the 3D assets and rendered the hero sequence.',
      es: 'Preparé los assets 3D y rendericé la secuencia de la portada.',
    },
    process: {
      en: 'Each render captures the light and shadows at a different time of day. Scrolling picks which image appears, so you can go from night back to sunrise while the video on the tablet keeps playing forward.',
      es: 'Cada render captura la luz y las sombras de un momento del día. El scroll elige qué imagen se muestra, así podés volver de la noche al amanecer mientras el video de la tablet sigue avanzando.',
    },
    image: {
      src: '/work/daylight-dc-1.webp',
      alt: {
        en: 'The Daylight DC-1 tablet and keyboard on a desk in warm light.',
        es: 'La tablet Daylight DC-1 y su teclado sobre un escritorio bajo una luz cálida.',
      },
    },
    article: { title: 'Elevating Daylight’s GTM Strategy', url: 'https://basement.studio/post/elevating-daylights-gtm-strategy' },
  },
  {
    id: 'nextjs-conf', name: 'Next.js Conf', year: '2023–2024',
    kind: { en: '3D for the web', es: '3D para web' },
    description: {
      en: 'I handled the 3D work for the Next.js Conf homepage hero in 2023 and 2024.',
      es: 'En 2023 y 2024 estuve a cargo del 3D de las portadas web de Next.js Conf.',
    },
    note: {
      en: 'I created the 3D assets visitors see when they land on each site and helped the team develop the visuals.',
      es: 'Creé los assets 3D que se ven al entrar a cada sitio y colaboré con el equipo en los visuales.',
    },
    image: {
      src: '/work/nextjs-conf-2024.webp',
      alt: {
        en: 'Translucent blue cubes on the interactive grid of the Next.js Conf 2024 homepage.',
        es: 'Cubos azules translúcidos sobre la grilla interactiva de la portada de Next.js Conf 2024.',
      },
    },
    article: {
      title: 'Next.js Conf 2024', url: 'https://basement.studio/showcase/nextjs-conf-raising-the-bar-again',
      label: { en: 'View the case study', es: 'Ver el caso de estudio' },
    },
  },
  {
    id: 'bview', name: 'B-View',
    kind: { en: 'Tool', es: 'Herramienta' },
    description: {
      en: 'I brought the tools I use every day to check 3D models before they go on the web into a single app.',
      es: 'Reuní en una sola app las herramientas que uso a diario para revisar modelos 3D antes de llevarlos a la web.',
    },
    note: {
      en: 'I designed and built it with the help of AI. It shows attributes, geometry, texture types and compression, and lets me optimize a model or compare two versions side by side.',
      es: 'La diseñé y la armé con ayuda de IA. Muestra atributos, geometría, tipos de textura y compresión, y me permite optimizar un modelo o comparar dos versiones.',
    },
    process: {
      en: 'It opens GLB, glTF, FBX and OBJ files, including Draco, Meshopt and KTX2 compression. I’m now adding a tool for creating materials.',
      es: 'Abre archivos GLB, glTF, FBX y OBJ, incluso con compresión Draco, Meshopt y KTX2. Ahora estoy sumando una herramienta para crear materiales.',
    },
    image: {
      src: '/work/b-view.webp', credit: 'B-View',
      alt: {
        en: 'B-View’s home screen, with inspect, optimize, studio and compare tabs above a drop zone for 3D files.',
        es: 'Pantalla de inicio de B-View, con las pestañas inspect, optimize, studio y compare sobre una zona para soltar archivos 3D.',
      },
    },
    article: { title: 'b-view.vercel.app', url: 'https://b-view.vercel.app/', label: { en: 'Open B-View', es: 'Abrir B-View' } },
  },
];

export function tagFor(work: Entry, lang: Language) {
  return work.year ? `${work.kind[lang]} / ${work.year}` : work.kind[lang];
}
