import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import AboutStudy from '@/components/portfolio/assembly/AboutStudy';
import s from '@/components/portfolio/assembly/plate.module.css';

export const metadata = {
  title: 'Under the hood — Sentinel 04 · Enzo Nicolas Navarro',
  description: 'An interactive exploded drawing of Sentinel 04 and the mechanical thinking behind it.',
};

export default function ExplodedStudy() {
  return <main className={s.page}>
    <header className={s.mast}>
      <Link href="/" prefetch={false} aria-label="ENN home">
        <img src="/brand/enn-cut.svg" width={64} height={26} alt="ENN" />
      </Link>
      <Link href="/#about" prefetch={false}><ArrowLeft size={16} aria-hidden /> Back to portfolio</Link>
    </header>
    <AboutStudy standalone />
  </main>;
}
