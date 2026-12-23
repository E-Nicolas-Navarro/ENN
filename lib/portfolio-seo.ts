import type { Metadata } from 'next';
import { artist } from '../components/portfolio/profile.ts';
import { workPath, works, type CaseStudy } from '../components/portfolio/works.ts';

// The apex redirects to www. Never derive public URLs from a preview host.
export const home = 'https://www.enicolasnavarro.com/';
export const absolute = (path: string) => new URL(path, home).href;
export const cover = '/studies/sentinel/v6/cover.webp';
export const description = 'Explore real-time 3D, shaders and VFX for the web and film by Enzo Nicolas Navarro, Technical Artist at basement.studio. From Vercel Ship to USAvionix.';

// These describe Nico's contribution, not authorship of entire client sites.
const snippets = {
  usavionix: {
    topic: '3D Terrain & VFX',
    text: 'How Enzo Nicolas Navarro built seamless 3D terrain, optimized the drone model and contributed flight effects for the USAvionix website at basement.studio.',
  },
  kinetic: {
    topic: '3D Environments & Lighting',
    text: 'Follow a five-second chase from a red laboratory to daylight. Enzo Nicolas Navarro breaks down the sets, lighting and render passes for Kinetic Rush.',
  },
  frutal: {
    topic: 'Blender Short Film',
    text: 'Explore the truck model, worn materials and clay-to-final comparison for Destino Frutal, a Blender short co-directed by Enzo Nicolas Navarro and Franco Camargo.',
  },
  basement: {
    topic: 'Real-Time 3D Office',
    text: 'Inside the virtual office at basement.studio: how Enzo Nicolas Navarro modeled a low-poly environment, packed textures and baked light for the web.',
  },
  ship: {
    topic: 'Liquid Shader in Blender',
    text: 'Enzo Nicolas Navarro on the 3D sets, black liquid shader and EXR render passes behind the Vercel Ship 2025 opening film by basement.studio.',
  },
  until: {
    topic: '3D Particle Animation',
    text: 'How Enzo Nicolas Navarro turned a 3D picnic scene into 65,536 colored points for the Until homepage, storing positions and color in three textures.',
  },
  daylight: {
    topic: 'DC-1 Product Rendering',
    text: 'From sunrise to night in one scroll: Enzo Nicolas Navarro prepared the 3D assets and rendered the Daylight DC-1 launch sequence at basement.studio.',
  },
  'nextjs-conf': {
    topic: '3D Conference Heroes',
    text: 'The 3D assets Enzo Nicolas Navarro created with the basement.studio team for the 2023 and 2024 Next.js Conf homepages, including the translucent cubes.',
  },
  bview: {
    topic: '3D Model Inspector',
    text: 'B-View is the tool Enzo Nicolas Navarro built to inspect, optimize and compare 3D models for the web, with support for glTF, GLB, FBX and OBJ.',
  },
} satisfies Record<CaseStudy['id'], { topic: string; text: string }>;

export function pageInfo(work?: CaseStudy) {
  const snippet = work && snippets[work.id];
  return {
    title: work && snippet ? `${work.name} — ${snippet.topic} | ${artist.name}`
      : `${artist.name} — Technical Artist | Real-Time 3D`,
    description: snippet?.text ?? description,
    url: work ? absolute(workPath(work)) : home,
    image: {
      url: absolute(`/share/${work?.slug ?? 'portfolio'}.jpg`),
      width: 1200, height: 630, type: 'image/jpeg',
      alt: work ? `${work.name} — ${work.image.alt}`
        : 'Enzo Nicolas Navarro, Technical Artist, alongside Sentinel 04, his hooded 3D robot with green lenses.',
    },
  };
}

export function pageMetadata(work?: CaseStudy): Metadata {
  const { title, description, url, image } = pageInfo(work);
  const preview = process.env.VERCEL_ENV && process.env.VERCEL_ENV !== 'production';
  return {
    title, description,
    alternates: { canonical: url },
    robots: preview ? { index: false, follow: false } : {
      index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1, 'max-video-preview': -1,
    },
    openGraph: {
      type: 'website', siteName: artist.name, locale: 'en_US',
      title, description, url, images: [image],
    },
    twitter: {
      card: 'summary_large_image', site: artist.xHandle, creator: artist.xHandle,
      title, description, images: [image],
    },
  };
}

const person = {
  '@type': 'Person', '@id': home + '#person',
  name: artist.name, alternateName: [artist.initials, 'Enzo Nicolás Navarro'],
  jobTitle: artist.role, url: home,
  worksFor: { '@type': 'Organization', name: 'basement.studio', url: 'https://basement.studio/' },
  sameAs: [artist.linkedin, artist.artstation, artist.x],
  knowsAbout: ['Real-time 3D', '3D modeling', 'Asset optimization', 'Shaders', 'Visual effects', 'Blender'],
};
const author = { '@id': person['@id'] };
const site = {
  '@type': 'WebSite', '@id': home + '#website', url: home, name: artist.name,
  alternateName: artist.initials, inLanguage: 'en', publisher: author,
};

export function structuredData(work?: CaseStudy) {
  const { title, description, url } = pageInfo(work);
  const page = {
    '@id': url + '#page', url, name: title, description, inLanguage: 'en',
    isPartOf: { '@id': site['@id'] }, author,
  };
  const content = work ? {
    ...page, '@type': 'WebPage',
    mainEntity: {
      '@type': 'CreativeWork', '@id': url + '#work', name: work.name, url,
      genre: work.kind, description: work.summary, contributor: author,
      image: absolute(work.image.src), citation: work.article.url,
    },
    breadcrumb: {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: artist.name, item: home },
        { '@type': 'ListItem', position: 2, name: work.name, item: url },
      ],
    },
  } : {
    ...page, '@type': 'ProfilePage', mainEntity: author,
    mentions: {
      '@type': 'ItemList', name: 'Selected work', numberOfItems: works.length,
      itemListElement: works.map((project, i) => ({
        '@type': 'ListItem', position: i + 1, name: project.name, url: absolute(workPath(project)),
      })),
    },
  };
  return { '@context': 'https://schema.org', '@graph': [site, person, content] };
}

// A title or caption containing "</script>" must stay data, not HTML.
export function jsonLd(value: unknown) {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}
