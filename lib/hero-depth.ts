// How far the hero has scrolled away, 0 (at rest) to 1 (gone), written by
// components/HeroDepth.tsx and read by the hero's render loop, which pushes
// the camera in and lets the courtyard lag behind the robot.
export const heroDepth = { value: 0 };
