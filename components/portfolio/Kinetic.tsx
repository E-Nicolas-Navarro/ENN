'use client';

import Image from 'next/image';
import { useState } from 'react';
import sheet from './Catalog.module.css';
import styles from './Kinetic.module.css';

// kinetic-passes.mp4 is one 2560 × 1080 video holding four 1280 × 540 passes
// of the same 120 frames, so the passes can never drift out of sync.
const passes = [
  { name: 'Final', note: 'The finished render, with materials, lighting and haze.' },
  { name: 'Light', note: 'Only light and shadow on the gray scene. This is where I set where the sun comes in.' },
  { name: 'Clay', note: 'The whole scene in gray, to check shapes, scale and composition.' },
  { name: 'Wireframe', note: 'The full topology, from the buildings to the climbing plants.' },
];

const steps = [
  { file: 'cloth',
    name: 'Clothing', alt: 'Shirt and trouser patterns in Marvelous Designer next to the character in a T-pose.',
      note: 'I cut the clothing patterns in Marvelous Designer.' },
  { file: 'robot',
    name: 'Robot', alt: 'The box robot with jointed legs in Blender, above a timeline full of keyframes.',
      note: 'The box robot the character chases, with its jointed legs.' },
  { file: 'scientists',
    name: 'Scientists', alt: 'Three monitor-headed scientists in white lab coats in Blender.',
      note: 'The lab scientists, wearing simulated lab coats.' },
  { file: 'props',
    name: 'Set dressing', alt: 'An arcade cabinet, an old monitor and a poster in the corridor, inside Blender.',
      note: 'The arcade, monitors and posters give the corridor a story.' },
  { file: 'street',
    name: 'Street', alt: 'Buildings with plants and graffiti on the street in the final shot, inside Blender.',
      note: 'The street in the final shot, with buildings, plants and graffiti.' },
];

export function KineticBreakdown() {
  // 0–3 shows one pass full size; 4 shows all four side by side.
  const [pass, setPass] = useState(0);
  const all = pass === 4;
  const transform = all ? 'scale(.5)' : `translate(${-50 * (pass % 2)}%, ${-50 * Math.floor(pass / 2)}%)`;

  return <>
    <section className={styles.passes} aria-labelledby="kinetic-passes">
      <div className={styles.heading}>
        <h4 id="kinetic-passes">Render passes</h4>
        <p role="status"><span key={pass} className={styles.note}>{all
          ? 'All four passes of the same shot, in sync frame by frame.'
          : passes[pass].note}</span></p>
      </div>
      <div className={styles.viewer}>
        <video src="/work/kinetic-passes.mp4" poster="/work/kinetic-passes.webp" style={{ transform }}
          autoPlay muted loop playsInline preload="metadata" width="2560" height="1080"
          aria-label="Kinetic Rush: final render, light pass, clay model and wireframe of the same shot." />
        {all && <ol className={styles.labels} aria-hidden="true">
          {passes.map(p => <li key={p.name}>{p.name}</li>)}
        </ol>}
      </div>
      <div className={sheet.ruler} role="group" aria-label="Choose pass">
        {passes.map((p, i) => <button key={p.name} aria-pressed={pass === i} onClick={() => setPass(i)}>{p.name}</button>)}
        <button aria-pressed={all} onClick={() => setPass(4)}>All</button>
      </div>
    </section>
    <section className={styles.passes} aria-labelledby="kinetic-reel">
      <div className={styles.heading}>
        <h4 id="kinetic-reel">Making of</h4>
        <p>The full reel, with sound: from the T-pose and the gray blockout to the final shot.</p>
      </div>
      <video className={styles.reel} src="/work/kinetic-reel.mp4" poster="/work/kinetic-reel.jpg"
        aria-label="Kinetic Rush making-of reel: the final shots, the character in a T-pose, the scientists and the set in Blender, the gray blockout, then the final street shot."
        controls playsInline preload="none" width="1280" height="720" />
    </section>
    <section className={styles.process} aria-labelledby="kinetic-process">
      <h4 id="kinetic-process">Process</h4>
      <ol>
        {steps.map((step, i) => <li key={step.file}>
          <figure>
            <span className={styles.shot}>
              <Image src={`/work/kinetic-${step.file}.webp`} alt={step.alt} fill
                sizes="(max-width: 700px) 92vw, (max-width: 1100px) 45vw, 28vw" />
            </span>
            <figcaption><b>{String(i + 1).padStart(2, '0')} {step.name}</b>{step.note}</figcaption>
          </figure>
        </li>)}
      </ol>
    </section>
  </>;
}
