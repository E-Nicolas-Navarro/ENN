import type { Carrier } from './mechanism';

type Pin = [Carrier, number, number, number];
type Chapter = {
  name: string;
  detail: string;
  parts: Carrier[];
  pin: Pin;
  opposite?: Pin;
  left: boolean;
  height: number;
};

// Pin positions are points on the assembled model in millimetres, not
// percentages of an image. Side-specific callouts follow the near side.
export const chapters: Chapter[] = [
  {
    name: 'Optical pair',
    detail: 'I gave the eyes different diameters but kept their centers exactly 150 mm apart on one axis. The face reads as asymmetric without tilting the gaze.',
    parts: ['survey', 'bezel', 'range'],
    pin: ['bezel', 75, 0, 196], opposite: ['range', -75, 0, 186],
    left: true, height: .46,
  },
  {
    name: 'Cranial shell',
    detail: 'I built the skull first, then fitted the ceramic panels over it. The narrow gaps between plates carry the silhouette from the brow to the back of the head.',
    parts: ['frame', 'brow', 'vault', 'back'],
    pin: ['brow', 0, 144, 153],
    left: true, height: .13,
  },
  {
    name: 'Temple drives',
    detail: 'I grouped the cables and fasteners around a circular hub on each side. From the profile, those rings echo the lenses you see from the front.',
    parts: ['templeL', 'templeR'],
    pin: ['templeR', 182, -13, -21], opposite: ['templeL', -182, -13, -21],
    left: false, height: .24,
  },
  {
    name: 'Jaw linkage',
    detail: 'The cheek channels carry the smaller sensors. I set the jaw rails behind them so the metal links stay visible even when the head turns.',
    parts: ['cheekL', 'cheekR', 'jawL', 'jawR'],
    pin: ['jawR', 135, -135, 58], opposite: ['jawL', -135, -135, 58],
    left: false, height: .59,
  },
  {
    name: 'Neck pistons',
    detail: 'When Sentinel turns to follow your cursor, I recalculate the distance between each pair of sockets. The rods slide inside their sleeves instead of stretching.',
    parts: ['pistonL', 'pistonR', 'joint', 'stem', 'base'],
    pin: ['pistonR', 95, -267, 36], opposite: ['pistonL', -95, -267, 36],
    left: false, height: .87,
  },
  {
    name: 'Respirator',
    detail: 'I recessed the grille 16 mm behind the lip of the filter. That small pocket of shadow gives the mouth depth, especially in profile.',
    parts: ['intake', 'bridge', 'filter', 'chin'],
    pin: ['filter', 0, -160, 197],
    left: true, height: .77,
  },
];

export const number = (n: number) => String(n).padStart(2, '0');
