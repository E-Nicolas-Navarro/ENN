'use client';

import Image from 'next/image';
import { ProjectGallery, type GalleryPosition } from './ProjectGallery';
import styles from './Kinetic.module.css';

// In chase order. Each process still has a matching frame in the local final cut.
export const details = [
  { file: 'scientists', frame: 7, name: 'Lab · Scientists',
    alt: 'Three monitor-headed scientists in white lab coats in Blender.',
    note: 'Behind the red glass, the three scientists wear simulated lab coats.' },
  { file: 'robot', frame: 31, name: 'Lab · Robot',
    alt: 'The box robot with jointed legs in Blender, above a timeline full of keyframes.',
    note: 'The box on jointed legs is the little robot the runner is chasing.' },
  { file: 'cloth', frame: 46, name: 'Corridor · Clothing',
    alt: 'Clothing patterns in Marvelous Designer next to the character in a T-pose.',
    note: 'I cut the runner’s clothing patterns in Marvelous Designer.' },
  { file: 'props', frame: 63, name: 'Corridor · Set dressing',
    alt: 'An arcade cabinet, an old monitor and a poster in the corridor, inside Blender.',
    note: 'The runner passes this arcade cabinet just before the exit.' },
  { file: 'street', frame: 112, name: 'Street · Buildings',
    alt: 'Buildings with plants and graffiti on the street in the final shot, inside Blender.',
    note: 'Graffiti and climbing plants break up the concrete outside the lab.' },
];

export function KineticDetails(position: GalleryPosition) {
  return <ProjectGallery label="Kinetic Rush details" {...position}>
    {details.map(shot => <div key={shot.file} className={styles.shot}>
      <Image src={`/work/kinetic-${shot.file}.webp`} alt={shot.alt} fill draggable={false}
        sizes="(max-width: 959px) 94vw, (max-width: 1600px) 56vw, 880px" />
    </div>)}
  </ProjectGallery>;
}
