import type { MetadataRoute } from 'next';
import { workPath, works } from '../components/portfolio/works.ts';
import { absolute, cover, home } from '../lib/portfolio-seo.ts';

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: home, images: [absolute(cover)] },
    ...works.map(work => ({
      url: absolute(workPath(work)),
      images: [absolute(work.image.src)],
    })),
  ];
}
