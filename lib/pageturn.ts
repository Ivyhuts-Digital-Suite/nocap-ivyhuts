/** Joint positions (fraction of page width) and the extra bend at each joint, in degrees. */
export const JOINTS = [0, 0.42, 0.66, 0.84, 1];
export const BEND = [0, 16, 22, 28];
export type Dir = 1 | -1;
export type MotionMode = "full" | "reduced" | "off";

export const rad = (d: number) => (d * Math.PI) / 180;
/** Cumulative rotation of segment i at progress p. Negative = free edge lifts toward the viewer and sweeps left. */
export function cumAngle(i: number, p: number): number {
  const env = Math.sin(Math.PI * p);
  let a = -180 * p;
  for (let k = 1; k <= i; k++) a -= BEND[k] * env;
  return a;
}
export function edgeX(W: number, p: number): number {
  let x = 0;
  for (let i = 0; i < JOINTS.length - 1; i++) x += (JOINTS[i + 1] - JOINTS[i]) * W * Math.cos(rad(cumAngle(i, p)));
  return x;
}

