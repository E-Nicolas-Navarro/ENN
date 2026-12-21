import type { MetadataRoute } from 'next';
import { artist } from '@/components/portfolio/profile';
import { description } from '@/lib/portfolio-seo';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${artist.name} — ${artist.role}`,
    short_name: artist.initials,
    description,
    lang: 'en',
    start_url: '/',
    display: 'browser',
    background_color: '#000000',
    theme_color: '#000000',
    icons: [{ src: '/icon', sizes: '192x192', type: 'image/png' }],
  };
}
