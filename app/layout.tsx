import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = {
  title: 'ENN — Enzo Nicolas Navarro · Technical Artist',
  description: 'Enzo Nicolas Navarro, Technical Artist at basement.studio. I build tools and test 3D scenes in the browser to keep interactions smooth without losing visual detail.',
  robots: { index: false, follow: false },
  icons: { icon: '/brand/enn-cut.svg' },
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" data-scroll-behavior="smooth"><body>{children}</body></html>;
}
