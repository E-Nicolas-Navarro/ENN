import type { Metadata, Viewport } from 'next';
import { artist } from '@/components/portfolio/profile';
import { home } from '@/lib/portfolio-seo';
import './globals.css';

const verification = process.env.GOOGLE_SITE_VERIFICATION?.trim();

export const metadata: Metadata = {
  metadataBase: new URL(home),
  title: artist.name,
  applicationName: artist.initials,
  authors: [{ name: artist.name, url: home }],
  creator: artist.name,
  publisher: artist.name,
  verification: verification ? { google: verification } : undefined,
};

export const viewport: Viewport = { themeColor: '#000000', colorScheme: 'dark' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" data-scroll-behavior="smooth">
    <head>
      <link rel="preload" as="font" type="font/woff2" crossOrigin="anonymous" href="/fonts/geist-latin.woff2" />
      <link rel="preload" as="font" type="font/woff2" crossOrigin="anonymous" href="/fonts/geist-mono-latin.woff2" />
    </head>
    <body>{children}</body>
  </html>;
}
