// "Sentido do fio": the grain arrow of a panel. The angle is in degrees, 0 points down (↓) and the
// angle turns clockwise on screen (y grows downwards), so 270 points right (→), as on new panels of
// the original editor's examples.
import type { Vec } from './pattern-geometry';

export interface GrainOption {
  angle: number;
  arrow: string;
}

/** The 8 arrows of the select, in the order the original lists them (starting at →). */
export const grainOptions: GrainOption[] = [
  { angle: 270, arrow: '→' },
  { angle: 315, arrow: '↘' },
  { angle: 0, arrow: '↓' },
  { angle: 45, arrow: '↙' },
  { angle: 90, arrow: '←' },
  { angle: 135, arrow: '↖' },
  { angle: 180, arrow: '↑' },
  { angle: 225, arrow: '↗' },
];

export function normalizeAngle(degrees: number): number {
  return ((Math.round(degrees) % 360) + 360) % 360;
}

/** Unit vector the arrow points to. */
export function grainVector(angle: number): Vec {
  const radians = (angle * Math.PI) / 180;
  const x = -Math.sin(radians);
  const y = Math.cos(radians);
  return { x: Math.abs(x) < 1e-9 ? 0 : x, y: Math.abs(y) < 1e-9 ? 0 : y };
}

/** The arrow closest to an angle (for the select when a panel was rotated freely). */
export function closestGrainOption(angle: number): GrainOption {
  const a = normalizeAngle(angle);
  const gap = (option: GrainOption) => Math.min(Math.abs(option.angle - a), 360 - Math.abs(option.angle - a));
  return grainOptions.reduce((best, option) => (gap(option) < gap(best) ? option : best));
}

/** The swap icon next to the select: turns the arrow around. */
export function reverseGrain(angle: number): number {
  return normalizeAngle(angle + 180);
}
