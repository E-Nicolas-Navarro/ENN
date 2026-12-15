'use client';
import { Play } from 'lucide-react';
import { useState } from 'react';
/** Local poster until clicked; YouTube (privacy-enhanced) only loads on demand. */
export default function YouTubeLite({ id, poster, title, playLabel }: { id: string; poster: string; title: string; playLabel: string }) {
  const [active, setActive] = useState(false);
  return <div className="yt">
    {active
      ? <iframe src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`} title={title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
      : <button type="button" onClick={() => setActive(true)} aria-label={`${playLabel}: ${title}`}>
          <img src={poster} alt="" width="1280" height="720" loading="lazy" />
          <span aria-hidden="true"><Play aria-hidden="true" size="1em" strokeWidth={1.75} style={{ verticalAlign: "-0.12em" }} /> {playLabel}</span>
        </button>}
  </div>;
}
