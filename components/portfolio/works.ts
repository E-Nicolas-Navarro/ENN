// Project content for the "Selected work" grid. One entry per project. Sources
// and attribution limits for each case live in docs/content-brief.md.
export type Still = { src: string; alt: string; credit?: string };
export type Clip = { src: string; poster: string; label: string };
type Article = { title: string; url: string; label?: string };

export type CaseStudy = {
  id: 'basement' | 'usavionix' | 'ship' | 'until' | 'daylight' | 'nextjs-conf' | 'bview';
  image: Still;
  article: Article;
  /** Recognition for the site as a whole, not an individual credit. */
  recognition?: { organization: string; date: string; title: string; url: string };
  /** Nico's own contribution. */
  note: string;
  /** How it was done. */
  process?: string;
};

type Entry = {
  name: string;
  /** Kind of work; rendered as "kind / year". */
  kind: string;
  /** Missing years are still to be confirmed by Nico. */
  year?: string;
  /** Project context: what it is and who made it. */
  description: string;
} & (CaseStudy | { id: 'kinetic'; video: Clip } | { id: 'frutal'; breakdown: string });

export const works: Entry[] = [
  {
    id: 'kinetic', name: 'Kinetic Rush', year: '2024',
    kind: 'Personal',
    description: 'Made for Kinetic Rush, Pwnisher’s 3D community challenge. The run-cycle animation was provided; the environment, lighting and render are mine: out of the lab, down the corridor and into the street.',
    video: {
      src: '/work/kinetic-rush.mp4', poster: '/work/kinetic-rush.jpg',
      label: 'Kinetic Rush: a character chases a small walking box robot through a lab and out into the street.',
    },
  },
  {
    id: 'frutal', name: 'Destino Frutal', year: '2024',
    kind: 'Short film',
    description: 'Animated short made in Blender together with Franco Camargo. I modeled, built many of the materials and shared part of the direction. Full credits at the end of the film.',
    breakdown: 'Truck breakdown: modeling and materials',
  },
  {
    id: 'basement', name: 'basement.studio',
    kind: '3D environment',
    description: 'We recreated our Mar del Plata office as an interactive 3D space for the web, drawing on the low-poly look of PS2 games.',
    note: 'I worked on modeling and optimizing the environment. I laid out custom UVs, reviewed texel density, grouped materials into atlases and baked the lighting into lightmaps.',
    process: 'Lightmaps and ambient occlusion let us keep soft shadows without recalculating them every frame. We compressed textures with KTX2 and geometry with Draco to reduce the download size.',
    image: {
      src: '/work/basement-home.webp',
      alt: 'The basement.studio homepage with the navigation above the 3D office, staircase, arcade cabinet and screens.',
    },
    article: { title: 'New Digital HQ', url: 'https://basement.studio/post/new-digital-hq-pt-1' },
  },
  {
    id: 'usavionix', name: 'USAvionix', year: '2026',
    kind: 'Terrain & VFX',
    description: 'Our team at basement.studio built the site around a single flight. As you scroll, a drone banks over mountain ridges toward a wildfire in the valley.',
    note: 'I optimized the drone model, built 3D terrain that loops seamlessly, and created some of the visual effects.',
    image: {
      src: '/work/usavionix.webp', credit: 'USAvionix',
      alt: 'A jet drone flying above forested mountain ridges on the USAvionix website.',
    },
    article: { title: 'Flight sequence', url: 'https://www.usavionix.com/', label: 'Visit website' },
    recognition: {
      organization: 'Awwwards', date: 'Sep 9, 2026',
      title: 'Site of the Day & Developer Award', url: 'https://www.awwwards.com/sites/usavionix',
    },
  },
  {
    id: 'ship', name: 'Vercel Ship 2025', year: '2025',
    kind: 'Shader & render',
    description: 'Our team at basement.studio made the animated short that opened Vercel’s conference in New York.',
    note: 'I worked on the 3D environments and built the shader for the final sequence in Blender. I combined position masks and procedural noise to turn objects into liquid-black silhouettes.',
    process: 'I managed the EXR handoff to post-production. I separated direct light, indirect light, reflections and volumetrics into individual channels so the team could adjust each pass without re-rendering.',
    image: {
      src: '/work/vercel-ship-office.webp',
      alt: 'Black liquid spreads across the office ceiling and floor as three people sit at their desks.',
    },
    article: { title: 'Behind the Ship', url: 'https://basement.studio/post/behind-the-ship' },
  },
  {
    id: 'until', name: 'Until',
    kind: 'Particles',
    description: 'We loaded 65,536 particles for Until’s homepage hero using three 256 × 256 pixel textures.',
    note: 'I built a point cloud on the surface of a 3D mesh. I placed more points in detailed areas and sampled the color at each point.',
    process: 'I used one pixel per particle in each texture. I stored the color in the first and split the XYZ coordinates across the other two for greater precision.',
    image: {
      src: '/work/until.webp',
      alt: 'A point cloud forms an overhead view of two people on a blue blanket on the grass.',
    },
    article: { title: 'Until: Giving Cryopreservation Its True Identity', url: 'https://basement.studio/post/until-giving-cryopreservation-its-true-identity' },
  },
  {
    id: 'daylight', name: 'Daylight',
    kind: 'Rendering',
    description: 'For the DC-1 launch, our team at basement.studio showed what a day with the tablet looks like, from morning to night.',
    note: 'I prepared the 3D assets and rendered the hero sequence.',
    process: 'Each render captures the light and shadows at a different time of day. Scrolling picks which image appears, so you can go from night back to sunrise while the video on the tablet keeps playing forward.',
    image: {
      src: '/work/daylight-dc-1.webp',
      alt: 'The Daylight DC-1 tablet and keyboard on a desk in warm light.',
    },
    article: { title: 'Elevating Daylight’s GTM Strategy', url: 'https://basement.studio/post/elevating-daylights-gtm-strategy' },
  },
  {
    id: 'nextjs-conf', name: 'Next.js Conf', year: '2023–2024',
    kind: '3D for the web',
    description: 'I handled the 3D work for the Next.js Conf homepage hero in 2023 and 2024.',
    note: 'I created the 3D assets visitors see when they land on each site and helped the team develop the visuals.',
    image: {
      src: '/work/nextjs-conf-2024.webp',
      alt: 'Translucent blue cubes on the interactive grid of the Next.js Conf 2024 homepage.',
    },
    article: {
      title: 'Next.js Conf 2024', url: 'https://basement.studio/showcase/nextjs-conf-raising-the-bar-again',
      label: 'View the case study',
    },
  },
  {
    id: 'bview', name: 'B-View',
    kind: 'Tool',
    description: 'I brought the tools I use every day to check 3D models before they go on the web into a single app.',
    note: 'I designed and built it with the help of AI. It shows attributes, geometry, texture types and compression, and lets me optimize a model or compare two versions side by side.',
    process: 'It opens GLB, glTF, FBX and OBJ files, including Draco, Meshopt and KTX2 compression. I’m now adding a tool for creating materials.',
    image: {
      src: '/work/b-view.webp', credit: 'B-View',
      alt: 'B-View’s home screen, with inspect, optimize, studio and compare tabs above a drop zone for 3D files.',
    },
    article: { title: 'b-view.vercel.app', url: 'https://b-view.vercel.app/', label: 'Open B-View' },
  },
];

export function tagFor(work: Entry) {
  return work.year ? `${work.kind} / ${work.year}` : work.kind;
}
