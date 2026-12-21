import { ArrowLeft, ArrowRight } from 'lucide-react';
import { notFound } from 'next/navigation';
import PortfolioData from '@/components/PortfolioData';
import PortfolioHeader from '@/components/PortfolioHeader';
import { WorkDetail } from '@/components/portfolio/WorkGrid';
import { artist } from '@/components/portfolio/profile';
import { tagFor, workPath, works } from '@/components/portfolio/works';
import { pageMetadata } from '@/lib/portfolio-seo';
import grid from '@/components/portfolio/WorkGrid.module.css';
import sheet from '@/components/portfolio/Catalog.module.css';
import s from './project.module.css';

export const dynamicParams = false;

export function generateStaticParams() {
  return works.map(({ slug }) => ({ slug }));
}

type Props = { params: Promise<{ slug: string }> };

async function project({ params }: Props) {
  const { slug } = await params;
  return works.find(work => work.slug === slug) ?? notFound();
}

export async function generateMetadata(props: Props) {
  return pageMetadata(await project(props));
}

export default async function Project(props: Props) {
  const work = await project(props);
  const index = works.indexOf(work);
  const next = works[(index + 1) % works.length];
  return <>
    <PortfolioData work={work} />
    <a className="skip" href="#main">Skip to content</a>
    <PortfolioHeader standalone />
    <main id="main" className={`${grid.grid} ${s.page}`}>
      <article>
        <header className={s.heading}>
          <span className={s.number} aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
          <h1 id={`title-${work.id}`}>{work.name}</h1>
          <span className={s.tag}>{tagFor(work)}</span>
        </header>
        <div className={`${sheet.theme} ${sheet.wrap} ${grid.inline}`}>
          <WorkDetail work={work} />
        </div>
      </article>
      <nav className={s.navigation} aria-label="Selected work">
        <a href={`/#open-${work.id}`}><ArrowLeft aria-hidden /> All work</a>
        <a href={workPath(next)} rel="next"><span>Next</span> {next.name} <ArrowRight aria-hidden /></a>
      </nav>
      <footer className={s.credit}><a href="/">{artist.name}</a> / {artist.role}</footer>
    </main>
  </>;
}
