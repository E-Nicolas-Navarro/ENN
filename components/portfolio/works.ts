// Project content for the "Selected work" grid. One entry per project. Sources
// and attribution limits for each case live in docs/content-brief.md.
export type Still = { src: string; alt: string; credit?: string };
/** Pause points are zero-based frames in the local cut, not the source scene. */
export type Sequence = {
  src: string;
  poster?: string;
  audio?: true;
  fps: 24 | 30;
  frameCount: number;
  label: string;
  width: number;
  height: number;
  marks: { name: string; frame: number; start: number }[];
};
type Article = { title: string; url: string; label?: string };
type Pass = { name: string; note: string };

export type Study = { name: string; caption: string; credit: string } & (
  | { kind: 'video'; sequence: Sequence; loop?: true }
  | { kind: 'passes'; sequence: Sequence; layers: [Pass, Pass, Pass, Pass]; matchesResult?: true }
  | { kind: 'still' | 'truck' | 'compare' | 'details' }
  | { kind: 'film'; youtube: string }
);

export type CaseStudy = {
  id: 'usavionix' | 'kinetic' | 'frutal' | 'basement' | 'ship' | 'until' | 'daylight' | 'nextjs-conf' | 'bview';
  /** Public URL, independent of the grid order, title and legacy #open- anchors. */
  slug: string;
  name: string;
  kind: string;
  /** Missing years are still to be confirmed by Nico. */
  year?: string;
  /** The artist’s contribution at a glance. The full context stays in the open project. */
  summary: string;
  description: string;
  image: Still;
  article: Article;
  website?: string;
  /** Each project opens on its result. Optional studies share that same viewer. */
  studies: [Study & { name: 'Result' }, ...Study[]];
  /** Recognition for the site as a whole, not an individual credit. */
  recognition?: { organization: string; date: string; title: string; url: string };
  /** Nico's own contribution. */
  note: string;
  /** How it was done. */
  process?: string;
};

// The film and its four render passes share a timeline, including pause points.
const chase = {
  fps: 24, frameCount: 120,
  marks: [
    { name: 'Lab', frame: 18, start: 0 },
    { name: 'Corridor', frame: 67, start: 1.8 },
    { name: 'Street', frame: 110, start: 3.5 },
  ],
} satisfies Pick<Sequence, 'fps' | 'frameCount' | 'marks'>;

export const works: CaseStudy[] = [
  {
    id: 'usavionix', slug: 'usavionix', name: 'USAvionix', year: '2026',
    kind: 'Terrain & VFX',
    summary: 'I built the looping terrain, optimized the drone model and contributed to the VFX.',
    description: 'For USAvionix, our team at basement.studio built the site around a single flight. As you scroll, a drone banks over mountain ridges toward a wildfire in the valley.',
    note: 'I built a mountain range that repeats without a visible seam.',
    process: 'I also optimized the drone model for the web and created some of the flight effects.',
    image: {
      src: '/work/usavionix.webp', credit: 'USAvionix',
      alt: 'A jet drone flying above forested mountain ridges on the USAvionix website.',
    },
    studies: [{ name: 'Result', caption: 'Flight sequence', credit: 'Image: USAvionix', kind: 'still' }],
    article: { title: 'Flight sequence', url: 'https://www.usavionix.com/', label: 'Visit website' },
    recognition: {
      organization: 'Awwwards', date: 'Sep 9, 2026',
      title: 'Site of the Day & Developer Award', url: 'https://www.awwwards.com/sites/usavionix',
    },
  },
  {
    id: 'kinetic', slug: 'kinetic-rush', name: 'Kinetic Rush', year: '2024',
    kind: 'Personal',
    summary: 'I built and lit the lab, corridor and street around a supplied run cycle.',
    description: 'For Pwnisher’s Kinetic Rush challenge, every artist started with the same run cycle. I had five seconds to take the chase outside.',
    note: 'I built, lit and rendered the lab, the corridor and the street.',
    process: 'The lab glows red. The corridor falls into shadow before the runner bursts into daylight. Those shifts in light separate the three spaces in one continuous shot.',
    image: {
      src: '/work/kinetic-rush.jpg',
      alt: 'A runner and a box robot pass a red laboratory on their way to the street.',
    },
    studies: [
      {
        name: 'Result', caption: 'Final shot · 5 seconds', credit: 'Kinetic Rush · 2024', kind: 'video', loop: true,
        sequence: {
          ...chase, src: '/work/kinetic-rush.mp4', width: 1600, height: 676,
          label: 'Kinetic Rush: a character chases a small walking box robot through a lab and out into the street.',
        },
      },
      {
        name: 'Passes', caption: 'Render passes', credit: 'Kinetic Rush · 2024', kind: 'passes', matchesResult: true,
        layers: [
          { name: 'Final', note: 'The finished render with materials, light and haze.' },
          { name: 'Light', note: 'Light and shadow alone reveal the path of the sun.' },
          { name: 'Clay', note: 'A gray render to check the shapes and scale of the set.' },
          { name: 'Wireframe', note: 'The topology of the buildings, props and climbing plants.' },
        ],
        sequence: {
          ...chase, src: '/work/kinetic-passes.mp4', poster: '/work/kinetic-passes.webp',
          width: 2560, height: 1080,
          label: 'The final render, lighting, clay and wireframe passes of the same chase.',
        },
      },
      { name: 'Details', caption: 'Inside the shot', credit: 'Kinetic Rush · 2024', kind: 'details' },
      {
        name: 'Making of', caption: 'Making of · with sound', credit: 'Kinetic Rush · 2024', kind: 'video',
        sequence: {
          src: '/work/kinetic-reel.mp4', poster: '/work/kinetic-reel.jpg', audio: true,
          width: 1280, height: 720, fps: 30, frameCount: 1078,
          label: 'Making of Kinetic Rush: the character rig, scientists, gray set and final street shot.',
          marks: [
            { name: 'Chase', frame: 94, start: 0 },
            { name: 'Cast', frame: 394, start: 6.3 },
            { name: 'Sets', frame: 811, start: 18.5 },
          ],
        },
      },
    ],
    article: { title: 'Kinetic Rush', url: 'https://kineticrush.createwithclint.com/', label: 'View challenge' },
  },
  {
    id: 'frutal', slug: 'destino-frutal', name: 'Destino Frutal', year: '2024',
    kind: 'Short film',
    summary: 'I modeled the truck, made its worn materials and co-directed the short with Franco Camargo.',
    description: 'Franco Camargo and I made Destino Frutal in Blender. The full credits are at the end of the film.',
    note: 'I modeled the truck, made many of its materials and co-directed the short.',
    process: 'Before I added rust and chipped paint, the truck had to have character in plain gray. The round headlights and narrow grille give it a face.',
    image: {
      src: '/work/destino-frutal.jpg',
      alt: 'The green fruit truck on the title card for the short film Destino Frutal.',
    },
    studies: [
      { name: 'Result', caption: 'Truck study', credit: 'Destino Frutal · 2024', kind: 'truck' },
      { name: 'Compare', caption: 'Drag to compare clay and final render', credit: 'Destino Frutal · 2024', kind: 'compare' },
      {
        name: 'Turntable', caption: 'From clay to the cab interior', credit: 'Destino Frutal · 2024', kind: 'video', loop: true,
        sequence: {
          src: '/work/frutal-truck-turntable.mp4', poster: '/work/frutal-truck-turntable.jpg',
          width: 1440, height: 812, fps: 30, frameCount: 630,
          label: 'The truck turns on a black stage: gray clay model, UV checker, final materials, then the cab interior.',
          marks: [
            { name: 'Clay', frame: 63, start: 0 },
            { name: 'Paint', frame: 259, start: 6.1 },
            { name: 'Cab', frame: 442, start: 10 },
          ],
        },
      },
      { name: 'Film', caption: 'Short film · full credits', credit: 'With Franco Camargo', kind: 'film', youtube: 'qyoi00mIv48' },
    ],
    article: { title: 'Destino Frutal', url: 'https://www.youtube.com/watch?v=qyoi00mIv48', label: 'Film and credits' },
  },
  {
    id: 'basement', slug: 'basement-studio', name: 'basement.studio',
    kind: '3D environment',
    website: 'https://basement.studio/',
    summary: 'I modeled our virtual office, packed textures into atlases and baked the lighting.',
    description: 'At basement.studio we recreated our Mar del Plata office in the low-poly style of PS2 games. I laid out custom UVs, checked texel density, packed materials into atlases and baked the lighting.',
    note: 'I modeled and optimized the office for the web.',
    process: 'Baked lightmaps and ambient occlusion give the office soft shadows without recalculating them every frame. We used KTX2 for the textures and Draco for the geometry to reduce download size.',
    image: {
      src: '/work/basement-home.webp',
      alt: 'The basement.studio homepage with the navigation above the 3D office, staircase, arcade cabinet and screens.',
    },
    studies: [{ name: 'Result', caption: 'Mar del Plata office', credit: 'Image: basement.studio', kind: 'still' }],
    article: { title: 'New Digital HQ', url: 'https://basement.studio/post/new-digital-hq-pt-1' },
  },
  {
    id: 'ship', slug: 'vercel-ship-2025', name: 'Vercel Ship 2025', year: '2025',
    kind: 'Shader & render',
    summary: 'I worked on the sets and built the shader that turns objects into liquid-black silhouettes.',
    description: 'For the opening film by basement.studio, I combined position masks with procedural noise in Blender to control how the liquid spreads.',
    note: 'I worked on the sets and built the shader that turns the office into black liquid.',
    process: 'I also split direct and indirect light, reflections and volumetrics into separate EXR channels so the post team could adjust each pass without re-rendering.',
    image: {
      src: '/work/vercel-ship-office.webp',
      alt: 'Black liquid spreads across the office ceiling and floor as three people sit at their desks.',
    },
    studies: [{ name: 'Result', caption: 'Opening film · Office', credit: 'Image: basement.studio', kind: 'still' }],
    article: { title: 'Behind the Ship', url: 'https://basement.studio/post/behind-the-ship' },
  },
  {
    id: 'until', slug: 'until', name: 'Until',
    kind: 'Particles',
    website: 'https://www.untillabs.com/',
    summary: 'I mapped 65,536 particles to pixels in three textures for the homepage scroll.',
    description: 'For the Until homepage, I distributed points across a 3D mesh, placing more of them where the shape changes quickly. I sampled the color at each point.',
    note: 'I built the picnic scene out of 65,536 colored points.',
    process: 'Each point uses one pixel in three 256 × 256 textures. One stores color. I split the XYZ coordinates across the other two for precision.',
    image: {
      src: '/work/until.webp',
      alt: 'A point cloud forms an overhead view of two people on a blue blanket on the grass.',
    },
    studies: [{ name: 'Result', caption: 'Homepage · Picnic scene', credit: 'Image: basement.studio', kind: 'still' }],
    article: { title: 'Until: Giving Cryopreservation Its True Identity', url: 'https://basement.studio/post/until-giving-cryopreservation-its-true-identity' },
  },
  {
    id: 'daylight', slug: 'daylight-dc-1', name: 'Daylight',
    kind: 'Rendering',
    website: 'https://daylightcomputer.com/',
    summary: 'I rendered the DC-1 in changing light so visitors could scroll from morning to night.',
    description: 'For the launch, our team at basement.studio wanted to show a full day with the tablet in a single scroll.',
    note: 'I prepared the 3D assets and rendered the DC-1 from sunrise to night.',
    process: 'Each render captures a different moment in the day. Scroll back and the shadows retreat toward morning while the video on the tablet keeps playing forward.',
    image: {
      src: '/work/daylight-dc-1.webp',
      alt: 'The Daylight DC-1 tablet and keyboard on a desk in warm light.',
    },
    studies: [{ name: 'Result', caption: 'DC-1 launch', credit: 'Image: basement.studio', kind: 'still' }],
    article: { title: 'Elevating Daylight’s GTM Strategy', url: 'https://basement.studio/post/elevating-daylights-gtm-strategy' },
  },
  {
    id: 'nextjs-conf', slug: 'nextjs-conf', name: 'Next.js Conf', year: '2023–2024',
    kind: '3D for the web',
    summary: 'I created the 3D assets for the 2023 and 2024 conference homepages.',
    description: 'The 2024 homepage paired translucent blue cubes with an interactive grid. I worked with the team at basement.studio to develop the visuals.',
    note: 'I created the 3D assets for the 2023 and 2024 conference homepages.',
    image: {
      src: '/work/nextjs-conf-2024.webp',
      alt: 'Translucent blue cubes on the interactive grid of the Next.js Conf 2024 homepage.',
    },
    studies: [{ name: 'Result', caption: '2024 homepage', credit: 'Image: basement.studio', kind: 'still' }],
    article: {
      title: 'Next.js Conf 2024', url: 'https://basement.studio/showcase/nextjs-conf-raising-the-bar-again',
      label: 'View the case study',
    },
  },
  {
    id: 'bview', slug: 'b-view', name: 'B-View',
    kind: 'Tool',
    summary: 'I built the tool I use every day to inspect, optimize and compare 3D models.',
    description: 'I use B-View every day to check geometry, attributes, textures and compression before a model goes on the web. I can optimize a file and compare two versions side by side.',
    note: 'I designed and built a 3D model inspector with help from AI.',
    process: 'It opens GLB, glTF, FBX and OBJ files and supports Draco, Meshopt and KTX2. I’m working on a material editor.',
    image: {
      src: '/work/b-view.webp', credit: 'B-View',
      alt: 'B-View’s home screen, with inspect, optimize, studio and compare tabs above a drop zone for 3D files.',
    },
    studies: [{ name: 'Result', caption: 'Model inspector', credit: 'Image: B-View', kind: 'still' }],
    article: { title: 'b-view.vercel.app', url: 'https://b-view.vercel.app/', label: 'Open B-View' },
  },
];

export function tagFor(work: CaseStudy) {
  return work.year ? `${work.kind} / ${work.year}` : work.kind;
}

export function workPath(work: CaseStudy) {
  return `/work/${work.slug}`;
}
