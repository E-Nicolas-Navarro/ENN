'use client';

import Image from 'next/image';
import { useState } from 'react';
import sheet from './Catalog.module.css';
import styles from './Kinetic.module.css';

type Language = 'en' | 'es';

// kinetic-passes.mp4 is one 2560 × 1080 video holding four 1280 × 540 passes
// of the same 120 frames, so the passes can never drift out of sync.
const passes = [
  { es: { name: 'Final', note: 'El render terminado, con materiales, luz y niebla.' },
    en: { name: 'Final', note: 'The finished render, with materials, lighting and haze.' } },
  { es: { name: 'Luz', note: 'Solo luz y sombra sobre la escena gris. Así ajusté de dónde entra el sol.' },
    en: { name: 'Light', note: 'Only light and shadow on the gray scene. This is where I set where the sun comes in.' } },
  { es: { name: 'Arcilla', note: 'Toda la escena en gris para revisar formas, escala y composición.' },
    en: { name: 'Clay', note: 'The whole scene in gray, to check shapes, scale and composition.' } },
  { es: { name: 'Malla', note: 'La topología completa, de los edificios a las enredaderas.' },
    en: { name: 'Wireframe', note: 'The full topology, from the buildings to the climbing plants.' } },
];

const steps = [
  { file: 'cloth',
    es: { name: 'Ropa', alt: 'Patrones de remera y pantalón en Marvelous Designer junto al personaje en pose T.',
      note: 'Corté los patrones de la ropa en Marvelous Designer.' },
    en: { name: 'Clothing', alt: 'Shirt and trouser patterns in Marvelous Designer next to the character in a T-pose.',
      note: 'I cut the clothing patterns in Marvelous Designer.' } },
  { file: 'robot',
    es: { name: 'Robot', alt: 'El robot caja con patas articuladas en Blender, con la línea de tiempo llena de claves.',
      note: 'El robot caja que persigue el personaje, con sus patas articuladas.' },
    en: { name: 'Robot', alt: 'The box robot with jointed legs in Blender, above a timeline full of keyframes.',
      note: 'The box robot the character chases, with its jointed legs.' } },
  { file: 'scientists',
    es: { name: 'Científicos', alt: 'Tres científicos con cabeza de monitor y batas blancas en Blender.',
      note: 'Los científicos del laboratorio, con batas simuladas.' },
    en: { name: 'Scientists', alt: 'Three monitor-headed scientists in white lab coats in Blender.',
      note: 'The lab scientists, wearing simulated lab coats.' } },
  { file: 'props',
    es: { name: 'Ambientación', alt: 'Una máquina de arcade, un monitor viejo y un póster en el pasillo, dentro de Blender.',
      note: 'El arcade, los monitores y los pósters le dan historia al pasillo.' },
    en: { name: 'Set dressing', alt: 'An arcade cabinet, an old monitor and a poster in the corridor, inside Blender.',
      note: 'The arcade, monitors and posters give the corridor a story.' } },
  { file: 'street',
    es: { name: 'Calle', alt: 'Edificios con vegetación y grafitis en la calle del plano final, dentro de Blender.',
      note: 'La calle del final, con edificios, vegetación y grafitis.' },
    en: { name: 'Street', alt: 'Buildings with plants and graffiti on the street in the final shot, inside Blender.',
      note: 'The street in the final shot, with buildings, plants and graffiti.' } },
];

export function KineticBreakdown({ lang }: { lang: Language }) {
  // 0–3 shows one pass full size; 4 shows all four side by side.
  const [pass, setPass] = useState(0);
  const es = lang === 'es';
  const all = pass === 4;
  const transform = all ? 'scale(.5)' : `translate(${-50 * (pass % 2)}%, ${-50 * Math.floor(pass / 2)}%)`;

  return <>
    <section className={styles.passes} aria-labelledby="kinetic-passes">
      <div className={styles.heading}>
        <h4 id="kinetic-passes">{es ? 'Pases de render' : 'Render passes'}</h4>
        <p role="status"><span key={pass} className={styles.note}>{all
          ? (es ? 'Los cuatro pases del mismo plano, sincronizados cuadro a cuadro.' : 'All four passes of the same shot, in sync frame by frame.')
          : passes[pass][lang].note}</span></p>
      </div>
      <div className={styles.viewer}>
        <video src="/work/kinetic-passes.mp4" poster="/work/kinetic-passes.webp" style={{ transform }}
          autoPlay muted loop playsInline preload="metadata" width="2560" height="1080"
          aria-label={es ? 'Kinetic Rush: render final, pase de luz, modelo gris y malla del mismo plano.'
            : 'Kinetic Rush: final render, light pass, clay model and wireframe of the same shot.'} />
        {all && <ol className={styles.labels} aria-hidden="true">
          {passes.map(p => <li key={p.en.name}>{p[lang].name}</li>)}
        </ol>}
      </div>
      <div className={sheet.ruler} role="group" aria-label={es ? 'Elegir pase' : 'Choose pass'}>
        {passes.map((p, i) => <button key={p.en.name} aria-pressed={pass === i} onClick={() => setPass(i)}>{p[lang].name}</button>)}
        <button aria-pressed={all} onClick={() => setPass(4)}>{es ? 'Todos' : 'All'}</button>
      </div>
    </section>
    <section className={styles.process} aria-labelledby="kinetic-process">
      <h4 id="kinetic-process">{es ? 'Proceso' : 'Process'}</h4>
      <ol>
        {steps.map((step, i) => <li key={step.file}>
          <figure>
            <span className={styles.shot}>
              <Image src={`/work/kinetic-${step.file}.webp`} alt={step[lang].alt} fill
                sizes="(max-width: 700px) 92vw, (max-width: 1100px) 45vw, 28vw" />
            </span>
            <figcaption><b>{String(i + 1).padStart(2, '0')} {step[lang].name}</b>{step[lang].note}</figcaption>
          </figure>
        </li>)}
      </ol>
    </section>
  </>;
}
