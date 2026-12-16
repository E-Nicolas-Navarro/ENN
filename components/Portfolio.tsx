'use client';
import { ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import KnifeExperiment from './KnifeExperiment';
import { SentinelStage } from './Sentinel';
import { useSentinel } from './useSentinel';
import AnimatedLogo from './AnimatedLogo';
import WorkGrid from './portfolio/WorkGrid';
import { profile } from './portfolio/profile';
import { works, tagFor } from './portfolio/works';
import { Decode, Glyphs } from './portfolio/HeroType';
import YouTubeLite from './YouTubeLite';
import SmoothScroll from './SmoothScroll';
import HeroPerspective from './HeroPerspective';
import HeroDepth from './HeroDepth';
const copy = {
  en: { work: 'Selected work', about: 'About', contact: 'Get in touch', role: 'Technical Artist at', inspect: 'Wireframe', replay: 'Replay', loading: 'Preparing the 3D study…', fallback: 'Still preview · 3D unavailable', ready: 'Move to explore the surface', study: 'Cut / A study in precision', note: 'Modeling, texturing & real-time exploration', projects: 'A few things I’ve helped bring to life.', projectNote: 'Personal work and projects with the team at basement.studio. Open a project to explore the process.', hello: 'Let’s make something worth looking at.', play: 'Play', wire: 'Wireframe' },
  es: { work: 'Proyectos', about: 'Sobre mí', contact: 'Contactar', role: 'Technical Artist en', inspect: 'Malla', replay: 'Repetir', loading: 'Preparando el estudio 3D…', fallback: 'Vista estática · 3D no disponible', ready: 'Mové el cursor para explorar la superficie', study: 'Cut / Un estudio de precisión', note: 'Modelado, texturizado y exploración en tiempo real', projects: 'Algunas experiencias que ayudé a crear.', projectNote: 'Proyectos personales y en equipo con basement.studio. Abrí un trabajo para ver el proceso.', hello: 'Creemos algo que valga la pena mirar.', play: 'Reproducir', wire: 'Malla' },
};
export default function Portfolio() {
  const [lang, setLang] = useState<'en' | 'es'>('en');
  const rig = useSentinel(true, 'hero');
  const t = copy[lang];
  const play = rig.intro === 'play';
  const bio = profile[lang];
  const gridWorks = works.map(w => {
    const base = { name: w.name, tag: tagFor(w, lang), description: w.description[lang] };
    if (w.id === 'kinetic') {
      const video = { ...w.video!, label: w.video!.label[lang] };
      return { ...base, id: w.id, video,
        image: { src: video.poster, alt: lang === 'es' ? 'Fotograma de Kinetic Rush' : 'Kinetic Rush film still' } };
    }
    if (w.id === 'frutal') return { ...base, id: w.id,
      image: { src: '/work/destino-frutal.jpg', alt: lang === 'es' ? 'Fotograma de Destino Frutal' : 'Destino Frutal film still' },
      film: <YouTubeLite id="qyoi00mIv48" poster="/work/destino-frutal.jpg" title="Destino Frutal" playLabel={t.play} /> };
    return { ...base, id: w.id, image: { ...w.image!, alt: w.image!.alt[lang] }, note: w.note![lang],
      process: w.process?.[lang], article: { ...w.article!, label: w.article!.label?.[lang] } };
  });
  useEffect(() => { const stored = localStorage.getItem('enn-language'); if (stored === 'es') setLang('es'); }, []);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  // The whole page crossfades into the other language in one move; images and
  // the portrait are identical in both snapshots, so only the text changes.
  function switchLanguage(next: 'en' | 'es') {
    localStorage.setItem('enn-language', next);
    if (next === lang) return;
    const swap = () => flushSync(() => setLang(next));
    if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return swap();
    document.startViewTransition(swap);
  }
  return <>
    <SmoothScroll />
    <a className="skip" href="#main">{lang === 'en' ? 'Skip to content' : 'Ir al contenido'}</a>
    <header className="header">
      <a href="#" aria-label="ENN — Enzo Nicolas Navarro" className="brand"><AnimatedLogo /></a>
      <nav aria-label={lang === 'en' ? 'Main navigation' : 'Navegación principal'}><a href="#work">{t.work}</a><a href="#about">{t.about}</a></nav>
      <div className="header-end"><div className="languages" aria-label="Language / Idioma">{(['en', 'es'] as const).map(l => <button key={l} aria-pressed={lang === l} onClick={() => switchLanguage(l)}>{l.toUpperCase()}</button>)}</div><a className="contact-link" href="#contact">{t.contact}<span aria-hidden="true"><ArrowUpRight aria-hidden="true" size="1em" strokeWidth={1.75} style={{ verticalAlign: "-0.12em" }} /></span></a></div>
    </header>
    <main id="main">
      <section className="identity-hero" aria-labelledby="hero-title" data-intro={rig.intro}>
        <div className="hero-person">
          <p className="hero-profession"><Decode text={t.role} play={play} delay={.05} duration={.42} /> <a href="https://basement.studio/" target="_blank" rel="noreferrer"><Decode text="basement.studio" play={play} delay={.3} duration={.4} /></a></p>
          <h1 id="hero-title" aria-label="Enzo Nicolas Navarro"><Glyphs text="Enzo Nicolas" /><br /><Glyphs text="Navarro" from={12} /><span className="hero-dot">.</span></h1>
          <p className="hero-positioning">{bio.headline}</p>
          <a className="work-link" href="#work"><Decode text={lang === 'en' ? 'View projects' : 'Ver proyectos'} play={play} delay={2.2} duration={.45} /><span aria-hidden="true"><ArrowDownRight aria-hidden="true" size="1em" strokeWidth={1.75} style={{ verticalAlign: "-0.12em" }} /></span></a>
        </div>
        <div id="sentinel" className="hero-sentinel"><SentinelStage hero rig={rig} lang={lang} /></div>
        <HeroPerspective intro={rig.intro} />
        <HeroDepth />
      </section>
      <section id="work" className="work-section"><span className="label">[01] {t.work}</span><div className="section-intro"><h2>{t.projects}</h2><p>{t.projectNote}</p></div>
        <WorkGrid lang={lang} works={gridWorks} />
      </section>
      <KnifeExperiment lang={lang} />
      <section id="about" className="about-section">
        <span className="label">[02] {t.about}</span>
        <h2>{bio.question}</h2>
        <div>
          <p>{bio.example}</p>
          <p>{bio.tools}</p>
          <p className="muted">{bio.background}</p>
        </div>
      </section>
      <footer id="contact" className="contact-section"><span className="label">[03] {t.contact}</span><h2>{t.hello}</h2><div><a className="email-link" href="mailto:enicolasnavarro@gmail.com">enicolasnavarro@gmail.com <ArrowUpRight aria-hidden="true" size="1em" strokeWidth={1.75} style={{ verticalAlign: "-0.12em" }} /></a><a href="https://www.linkedin.com/in/enzo-nicol%C3%A1s-navarro/" target="_blank" rel="noreferrer">LinkedIn <ArrowUpRight aria-hidden="true" size="1em" strokeWidth={1.75} style={{ verticalAlign: "-0.12em" }} /></a><a href="https://www.artstation.com/nicolas_navarro" target="_blank" rel="noreferrer">ArtStation <ArrowUpRight aria-hidden="true" size="1em" strokeWidth={1.75} style={{ verticalAlign: "-0.12em" }} /></a></div><span>ENN / Enzo Nicolas Navarro</span></footer>
    </main>
  </>;
}
