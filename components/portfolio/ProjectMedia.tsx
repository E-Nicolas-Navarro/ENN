'use client';

import Image from 'next/image';
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Maximize, Minimize, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import rail from './FramePlayer.module.css';
import styles from './WorkGrid.module.css';
import type { Sequence, Still } from './works';

export function ProjectImage({ image, thumbnail = false }: { image: Still; thumbnail?: boolean }) {
  return <span className={styles.still}>
    <Image src={image.src} alt={thumbnail ? '' : image.alt} fill
      loading={thumbnail ? 'lazy' : 'eager'} fetchPriority={thumbnail ? 'low' : 'high'}
      sizes={thumbnail
        ? '(max-width: 660px) 100vw, (max-width: 1023px) 25vw, (max-width: 1600px) 18vw, 288px'
        : '(max-width: 959px) 94vw, (max-width: 1600px) 56vw, 880px'} />
  </span>;
}

const counter = (frame: number) => String(frame).padStart(3, '0');
type InlineVideo = HTMLVideoElement & { webkitEnterFullscreen?: () => void };

function FullscreenButton({ stage, player }: {
  stage: RefObject<HTMLDivElement | null>; player: RefObject<InlineVideo | null>;
}) {
  const [fullscreen, setFullscreen] = useState<boolean | null>(null);
  useEffect(() => {
    const root = stage.current!;
    const change = () => setFullscreen(document.fullscreenElement === root);
    if (document.fullscreenEnabled || player.current?.webkitEnterFullscreen) change();
    root.addEventListener('fullscreenchange', change);
    return () => root.removeEventListener('fullscreenchange', change);
  }, [stage, player]);

  function expand() {
    if (fullscreen) void document.exitFullscreen();
    else if (document.fullscreenEnabled) void stage.current!.requestFullscreen().catch(() => setFullscreen(null));
    else player.current?.webkitEnterFullscreen?.();
  }

  return <button className={rail.icon} hidden={fullscreen === null}
    aria-label={fullscreen ? 'Exit full screen' : 'Full screen'} onClick={expand}>
    {fullscreen ? <Minimize size={18} /> : <Maximize size={18} />}
  </button>;
}

/** Put the controls outside the picture so a paused shot can be inspected edge to edge. */
export function FramePlayer({ sequence, image, loop = false, position, picture, tools }: {
  sequence: Sequence; image: Still; loop?: boolean;
  /** Shared only by alternate encodes of the exact same timeline. */
  position?: RefObject<number>;
  picture?: (video: ReactNode) => ReactNode;
  tools?: ReactNode;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const player = useRef<InlineVideo>(null);
  const slider = useRef<HTMLInputElement>(null);
  const readout = useRef<HTMLSpanElement>(null);
  const [muted, setMuted] = useState(false);
  const [scene, setScene] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const { frameCount, marks, fps, poster = image.src } = sequence;

  // Update the instruments at the video's cadence, not the React tree.
  function display(frame: number) {
    const n = Math.min(frame + 1, frameCount);
    if (position) position.current = n - 1;
    if (slider.current) slider.current.value = String(n);
    if (readout.current) readout.current.textContent = counter(n);
  }

  useEffect(() => {
    if (failed) return;
    const video = player.current!;
    const pause = () => { if (document.hidden) video.pause(); };
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting && !document.fullscreenElement) video.pause();
    });
    observer.observe(video);
    document.addEventListener('visibilitychange', pause);
    return () => {
      video.pause();
      observer.disconnect();
      document.removeEventListener('visibilitychange', pause);
    };
  }, [failed]);

  useEffect(() => {
    const video = player.current;
    if (failed || !playing || !video?.requestVideoFrameCallback) return;
    let id = video.requestVideoFrameCallback(tick);
    function tick(_: number, metadata: VideoFrameCallbackMetadata) {
      display(Math.round(metadata.mediaTime * fps));
      id = video!.requestVideoFrameCallback(tick);
    }
    return () => video.cancelVideoFrameCallback(id);
  }, [failed, playing, frameCount, fps, position]);

  function toggle() {
    const video = player.current!;
    if (video.paused) {
      void video.play().catch(error => {
        if (error.name !== 'AbortError') video.controls = true;
      });
    } else video.pause();
  }

  function seek(frame: number) {
    const video = player.current!;
    video.pause();
    video.currentTime = frame / fps;
    display(frame);
    setScene(marks.findLastIndex(mark => mark.start <= frame / fps));
  }

  if (failed) return <div className={rail.fallback}>
    <ProjectImage image={sequence.poster ? { src: poster, alt: sequence.label } : image} />
    <span role="status">Video unavailable · still preview</span>
  </div>;
  const video = <video ref={player} src={sequence.src} poster={poster} aria-label={sequence.label}
      width={sequence.width} height={sequence.height} playsInline muted={!sequence.audio || muted} loop={loop}
      preload="metadata"
      onLoadedMetadata={() => { if (position?.current) seek(position.current); }}
      onClick={e => { if (!e.currentTarget.controls) toggle(); }}
      onPlay={() => setPlaying(true)} onPause={e => {
        setPlaying(false);
        display(Math.floor(e.currentTarget.currentTime * fps + .01));
      }}
      onError={() => setFailed(true)}
      onTimeUpdate={e => {
        const video = e.currentTarget;
        if (video.seeking) return;
        const time = video.currentTime;
        if (video.paused || !video.requestVideoFrameCallback) display(Math.floor(time * fps + .01));
        setScene(marks.findLastIndex(mark => time >= mark.start));
      }} />;

  return <div className={rail.player} ref={stage}>
    <div className={rail.screen}>{picture ? picture(video) : video}</div>
    <div className={rail.controls} data-audio={sequence.audio}>
      <button className={rail.icon} aria-label={playing ? 'Pause video' : 'Play video'} onClick={toggle}>
        {playing ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}
      </button>
      <input ref={slider} aria-label="Video frame" type="range" min={1} max={frameCount} defaultValue={1}
        onChange={e => seek(e.currentTarget.valueAsNumber - 1)} />
      <span className={rail.counter} aria-hidden="true"><span ref={readout}>001</span> / {frameCount}</span>
      {sequence.audio && <button className={rail.icon} aria-label={muted ? 'Unmute' : 'Mute'} onClick={() => setMuted(!muted)}>
        {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
      </button>}
      <FullscreenButton stage={stage} player={player} />
      {tools ?? <div className={rail.marks} role="group" aria-label="Inspect frame">
        {marks.map(({ name, frame }, i) => <button key={name} aria-pressed={scene === i}
          style={{ left: frame / (frameCount - 1) * 100 + '%' }} onClick={() => seek(frame)}>{name}</button>)}
      </div>}
    </div>
  </div>;
}
