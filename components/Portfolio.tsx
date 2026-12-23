'use client';
import type { ReactNode } from 'react';
import { ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { SentinelStage } from './Sentinel';
import { useSentinel } from './useSentinel';
import PortfolioHeader from './PortfolioHeader';
import AboutStudy from './portfolio/assembly/AboutStudy';
import plate from './portfolio/assembly/plate.module.css';
import WorkGrid from './portfolio/WorkGrid';
import { artist, profile } from './portfolio/profile';
import { works as published, type CaseStudy } from './portfolio/works';
import { Decode, Glyphs } from './portfolio/HeroType';
import SmoothScroll from './SmoothScroll';
import HeroPerspective from './HeroPerspective';
import HeroDepth from './HeroDepth';
const t = { work: 'Selected work', about: 'About', contact: 'Get in touch', role: 'Technical Artist at', inspect: 'Wireframe', replay: 'Replay', loading: 'Preparing the 3D study…', fallback: 'Still preview · 3D unavailable', ready: 'Move to explore the surface', study: 'Cut / A study in precision', note: 'Modeling, texturing & real-time exploration', projects: 'Real-time 3D & film.', projectNote: 'Personal projects and work with basement.studio. Open one to see what I made and how.', hello: 'Let’s make something worth looking at.', wire: 'Wireframe' };
export default function Portfolio() {
  const rig = useSentinel(true, 'hero');
  return <PortfolioView rig={rig} immediateCopy />;
}

export function PortfolioView({ rig, take = 0, lens = true, children, works = published, immediateCopy = false }: {
  rig: ReturnType<typeof useSentinel>; take?: number; lens?: boolean; children?: ReactNode;
  works?: CaseStudy[]; immediateCopy?: boolean;
}) {
  // The public page is readable from its HTML. Only the comparison
  // synchronizes the type animation to the first frame of the portrait.
  const copy = immediateCopy ? 'static' : rig.intro;
  const play = copy === 'play';
  const bio = profile;
  return <>
    <SmoothScroll />
    <a className="skip" href="#main">Skip to content</a>
    <PortfolioHeader />
    <main id="main">
      <section className="identity-hero" aria-labelledby="hero-title" data-intro={rig.intro} data-copy={copy}>
        <div className="hero-person" key={take}>
          <p className="hero-profession"><Decode text={t.role} play={play} delay={.05} duration={.42} /> <a href="https://basement.studio/" target="_blank" rel="noreferrer"><Decode text="basement.studio" play={play} delay={.3} duration={.4} /></a></p>
          <h1 id="hero-title" aria-label="Enzo Nicolas Navarro">
            {immediateCopy ? <>Enzo Nicolas<br />Navarro</> : <><Glyphs text="Enzo Nicolas" /><br /><Glyphs text="Navarro" from={12} /></>}
            <span className="hero-dot">.</span>
          </h1>
          <p className="hero-positioning">{bio.headline}</p>
          <a className="work-link" href="#work"><Decode text="View projects" play={play} delay={2.2} duration={.45} /><span aria-hidden="true"><ArrowDownRight aria-hidden="true" size="1em" strokeWidth={1.75} style={{ verticalAlign: "-0.12em" }} /></span></a>
        </div>
        <div id="sentinel" className="hero-sentinel" data-lens={lens}><SentinelStage hero rig={rig} /></div>
        <HeroPerspective key={`guide-${take}`} intro={rig.intro} />
        <HeroDepth />
        {children}
      </section>
      <section id="work" className="work-section"><span className="label">[01] {t.work}</span><div className="section-intro"><h2>{t.projects}</h2><p>{t.projectNote}</p></div>
        <WorkGrid works={works} />
      </section>
      <section id="about" aria-labelledby="about-title" className={plate.page}>
        <AboutStudy />
      </section>
      <footer id="contact" className="contact-section">
        <span className="label">[03] {t.contact}</span>
        <h2>{t.hello}</h2>
        <div>
          <a className="email-link" href={`mailto:${artist.email}`}>{artist.email} <ArrowUpRight aria-hidden="true" size="1em" strokeWidth={1.75} style={{ verticalAlign: "-0.12em" }} /></a>
          <a href={artist.linkedin} target="_blank" rel="noreferrer">LinkedIn <ArrowUpRight aria-hidden="true" size="1em" strokeWidth={1.75} style={{ verticalAlign: "-0.12em" }} /></a>
          <a href={artist.artstation} target="_blank" rel="noreferrer">ArtStation <ArrowUpRight aria-hidden="true" size="1em" strokeWidth={1.75} style={{ verticalAlign: "-0.12em" }} /></a>
          <a href={artist.x} target="_blank" rel="me noreferrer" aria-label={`X (Twitter) ${artist.xHandle}`}>X (Twitter) <ArrowUpRight aria-hidden="true" size="1em" strokeWidth={1.75} style={{ verticalAlign: "-0.12em" }} /></a>
        </div>
        <span>{artist.initials} / {artist.name}</span>
      </footer>
    </main>
  </>;
}
