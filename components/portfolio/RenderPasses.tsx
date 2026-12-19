'use client';

import { useState, type CSSProperties, type RefObject } from 'react';
import { FramePlayer } from './ProjectMedia';
import type { Still, Study } from './works';
import styles from './RenderPasses.module.css';

// A single 2 × 2 video keeps all four layers synchronized, even while
// playing. Selecting a pass changes the crop, not the video or its time.
export function RenderPasses({ study, image, position }: {
  study: Extract<Study, { kind: 'passes' }>; image: Still; position: RefObject<number>;
}) {
  const { sequence, layers, matchesResult } = study;
  const [pass, select] = useState<number>(layers.length);
  const all = pass === layers.length;
  const transform = all ? 'scale(.5)' : `translate(${-50 * (pass % 2)}%, ${-50 * Math.floor(pass / 2)}%)`;
  const ratio = { '--ratio': sequence.width / sequence.height } as CSSProperties;

  return <FramePlayer sequence={sequence} image={image} position={matchesResult ? position : undefined} loop
    picture={video => <div className={styles.crop} style={ratio}>
      <div className={styles.quad} style={{ transform }}>{video}</div>
      {all && <ol className={styles.labels} aria-hidden="true">
        {layers.map(p => <li key={p.name}>{p.name}</li>)}
      </ol>}
    </div>}
    tools={<div className={styles.tools}>
      <div className={styles.options} role="group" aria-label="Choose pass">
        {layers.map((p, i) => <button key={p.name} aria-pressed={pass === i} onClick={() => select(i)}>{p.name}</button>)}
        <button aria-pressed={all} onClick={() => select(layers.length)}>All</button>
      </div>
      <span role="status">{all ? 'Four render passes, aligned frame by frame.' : layers[pass].note}</span>
    </div>} />;
}
