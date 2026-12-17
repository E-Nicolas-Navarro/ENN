'use client';
import type { ReactNode } from 'react';
import { ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { SentinelStage } from './Sentinel';
import { useSentinel } from './useSentinel';
import AnimatedLogo from './AnimatedLogo';
import AboutStudy from './portfolio/assembly/AboutStudy';
import plate from './portfolio/assembly/plate.module.css';
import WorkGrid from './portfolio/WorkGrid';
import { profile } from './portfolio/profile';
import { works, tagFor } from './portfolio/works';
import { Decode, Glyphs } from './portfolio/HeroType';
import YouTubeLite from './YouTubeLite';
import SmoothScroll from './SmoothScroll';
import HeroPerspective from './HeroPerspective';
import HeroDepth from './HeroDepth';
const t = { work: 'Selected work', about: 'About', contact: 'Get in touch', role: 'Technical Artist at', inspect: 'Wireframe', replay: 'Replay', loading: 'Preparing the 3D study…', fallback: 'Still preview · 3D unavailable', ready: 'Move to explore the surface', study: 'Cut / A study in precision', note: 'Modeling, texturing & real-time exploration', projects: 'A few things I’ve helped bring to life.', projectNote: 'Personal work and projects with the team at basement.studio. Open a project to explore the process.', hello: 'Let’s make something worth looking at.', play: 'Play', wire: 'Wireframe' };
export default function Portfolio() {
  const rig = useSentinel(true, 'hero');
  return <PortfolioView rig={rig} />;
}

export function PortfolioView({ rig, take = 0, lens = true, children }: {
  rig: ReturnType<typeof useSentinel>; take?: number; lens?: boolean; children?: ReactNode;
}) {
  const play = rig.intro === 'play';
  const bio = profile;
  const gridWorks = works.map(w => {
    const base = { name: w.name, tag: tagFor(w), description: w.description };
    if (w.id === 'kinetic') {
      const video = w.video!;
      return { ...base, id: w.id, video, image: { src: video.poster, alt: 'Kinetic Rush film still' } };
    }
    if (w.id === 'frutal') return { ...base, id: w.id,
      image: { src: '/work/destino-frutal.jpg', alt: 'Destino Frutal film still' },
      film: <YouTubeLite id="qyoi00mIv48" poster="/work/destino-frutal.jpg" title="Destino Frutal" playLabel={t.play} /> };
    return { ...base, id: w.id, image: w.image!, note: w.note!, process: w.process, article: w.article! };
  });
  return <>
    <SmoothScroll />
    <a className="skip" href="#main">Skip to content</a>
    <header className="header">
      <a href="#" aria-label="ENN — Enzo Nicolas Navarro" className="brand"><AnimatedLogo /></a>
      <nav aria-label="Main navigation"><a href="#work">{t.work}</a><a href="#about">{t.about}</a></nav>
      <a className="contact-link" href="#contact">{t.contact}<span aria-hidden="true"><ArrowUpRight aria-hidden="true" size="1em" strokeWidth={1.75} style={{ verticalAlign: "-0.12em" }} /></span></a>
    </header>
    <main id="main">
      <section className="identity-hero" aria-labelledby="hero-title" data-intro={rig.intro}>
        <div className="hero-person" key={take}>
          <p className="hero-profession"><Decode text={t.role} play={play} delay={.05} duration={.42} /> <a href="https://basement.studio/" target="_blank" rel="noreferrer"><Decode text="basement.studio" play={play} delay={.3} duration={.4} /></a></p>
          <h1 id="hero-title" aria-label="Enzo Nicolas Navarro"><Glyphs text="Enzo Nicolas" /><br /><Glyphs text="Navarro" from={12} /><span className="hero-dot">.</span></h1>
          <p className="hero-positioning">{bio.headline}</p>
          <a className="work-link" href="#work"><Decode text="View projects" play={play} delay={2.2} duration={.45} /><span aria-hidden="true"><ArrowDownRight aria-hidden="true" size="1em" strokeWidth={1.75} style={{ verticalAlign: "-0.12em" }} /></span></a>
        </div>
        <div id="sentinel" className="hero-sentinel" data-lens={lens}><SentinelStage hero rig={rig} /></div>
        <HeroPerspective key={`guide-${take}`} intro={rig.intro} />
        <HeroDepth />
        {children}
      </section>
      <section id="work" className="work-section"><span className="label">[01] {t.work}</span><div className="section-intro"><h2>{t.projects}</h2><p>{t.projectNote}</p></div>
        <WorkGrid works={gridWorks} />
      </section>
      <section id="about" aria-labelledby="about-title" className={plate.page}>
        <AboutStudy />
      </section>
      <footer id="contact" className="contact-section"><span className="label">[03] {t.contact}</span><h2>{t.hello}</h2><div><a className="email-link" href="mailto:enicolasnavarro@gmail.com">enicolasnavarro@gmail.com <ArrowUpRight aria-hidden="true" size="1em" strokeWidth={1.75} style={{ verticalAlign: "-0.12em" }} /></a><a href="https://www.linkedin.com/in/enzo-nicol%C3%A1s-navarro/" target="_blank" rel="noreferrer">LinkedIn <ArrowUpRight aria-hidden="true" size="1em" strokeWidth={1.75} style={{ verticalAlign: "-0.12em" }} /></a><a href="https://www.artstation.com/nicolas_navarro" target="_blank" rel="noreferrer">ArtStation <ArrowUpRight aria-hidden="true" size="1em" strokeWidth={1.75} style={{ verticalAlign: "-0.12em" }} /></a></div><span>ENN / Enzo Nicolas Navarro</span></footer>
    </main>
  </>;
}
