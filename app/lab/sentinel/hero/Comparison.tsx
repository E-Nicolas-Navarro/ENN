'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Link2, RotateCcw, Unlink2 } from 'lucide-react';
import { PortfolioView } from '@/components/Portfolio';
import { useSentinel } from '@/components/useSentinel';
import s from './comparison.module.css';

export default function Comparison() {
  const rig = useSentinel(true, 'hero');
  const controls = useRef<HTMLDivElement>(null);
  const [lens, setLens] = useState(true);
  const [matched, setMatched] = useState(true);
  const [take, setTake] = useState(0);

  const { replay } = rig;
  const play = useCallback((next: boolean, match = matched) => {
    if (!replay) return;
    replay(next ? 'lens' : match ? 'amber' : 'original');
    setMatched(match);
    setLens(next);
    setTake(n => n+1);
  }, [replay, matched]);

  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.repeat || e.altKey || e.metaKey || e.ctrlKey || !controls.current) return;
      const box = controls.current.getBoundingClientRect();
      if (box.bottom <= 0 || box.top >= window.innerHeight) return;
      switch (e.key.toLowerCase()) {
        case 'a': play(false); break;
        case 'b': play(true); break;
        case 'm': play(false,!matched); break;
        case 'r': play(lens); break;
      }
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [lens, matched, play]);

  const CameraLink = matched ? Link2 : Unlink2;
  return <PortfolioView rig={rig} take={take} lens={lens || matched}>
    <div className={s.controls} ref={controls} role="group" aria-label="Compare hero motion">
      {rig.failed ? <span>Still preview · 3D unavailable</span> :
        rig.intro !== 'pending' && rig.paused ? <span>Still preview · Reduced motion</span> :
        <>
          <button disabled={!replay} aria-pressed={!lens} onClick={() => play(false)} aria-keyshortcuts="A"><b>A</b> {matched ? 'Amber' : 'Original'}</button>
          <button disabled={!replay} aria-pressed={lens} onClick={() => play(true)} aria-keyshortcuts="B"><b>B</b> Lens</button>
          <button disabled={!replay} className={s.match} onClick={() => play(false,!matched)}
            aria-keyshortcuts="M" aria-pressed={matched} aria-label="Match A’s camera to B"
            title={matched ? 'Show A with the original camera (M)' : 'Match A’s camera to B (M)'}>
            <CameraLink aria-hidden size={16} /><span>Match camera</span>
          </button>
          <button disabled={!replay} onClick={() => play(lens)} aria-keyshortcuts="R" title="Replay (R)"><RotateCcw aria-hidden size={15} /> Replay</button>
        </>}
    </div>
  </PortfolioView>;
}
