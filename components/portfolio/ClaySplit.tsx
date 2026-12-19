import { MoveHorizontal } from 'lucide-react';
import type { ReactNode } from 'react';
import styles from './Catalog.module.css';

/** Use the same full-frame slider for a pair of stills or two decoded passes. */
export function ClaySplit({ split, setSplit, clay, children, finish = 'render' }: {
  split: number; setSplit: (value: number) => void;
  clay: ReactNode; children: ReactNode; finish?: string;
}) {
  return <div className={styles.comparison}>
    {children}
    <div style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}>{clay}</div>
    <span className={styles.handle} data-edge={split === 0 || split === 100} aria-hidden style={{ left: split + '%' }}>
      <MoveHorizontal size="1em" strokeWidth={1.75} />
    </span>
    <input type="range" aria-label="Clay model percentage"
      aria-valuetext={`${split}% clay, ${100 - split}% ${finish}`}
      min={0} max={100} value={split} onChange={e => setSplit(e.currentTarget.valueAsNumber)} />
  </div>;
}
