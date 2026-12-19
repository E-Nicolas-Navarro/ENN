'use client';

import { ArrowLeft, ArrowRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { useGallery } from './useGallery';
import styles from './Catalog.module.css';

export type GalleryPosition = { index: number; select: (index: number) => void };

/** Keep the gesture, keyboard commands and shot counter identical across studies. */
export function ProjectGallery({ index, select, label, children }: GalleryPosition & {
  label: string; children: ReactNode[];
}) {
  const last = children.length - 1;
  const { track, go, events } = useGallery(index, last, select);
  return <>
    <div className={styles.frame}>
      <div className={styles.stage} role="group" aria-roledescription="carousel" tabIndex={0}
        aria-label={`${label}. Use the left and right arrows to change views.`} {...events}>
        <div className={styles.track} ref={track} style={{ transform: `translate3d(${-100 * index}%,0,0)` }}>
          {children.map((shot, i) => <div key={i} aria-hidden={i !== index}>{shot}</div>)}
        </div>
      </div>
    </div>
    <div className={styles.navigation}>
      <button aria-label="Previous view" aria-disabled={!index} onClick={e => go(index - 1, e.detail > 0)}>
        <ArrowLeft aria-hidden size="1em" strokeWidth={1.75} />
      </button>
      <span>{index + 1} / {children.length}</span>
      <button aria-label="Next view" aria-disabled={index === last} onClick={e => go(index + 1, e.detail > 0)}>
        <ArrowRight aria-hidden size="1em" strokeWidth={1.75} />
      </button>
    </div>
  </>;
}
