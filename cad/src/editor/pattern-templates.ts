// Ready-made starting panels ("bases"), drawn from a few body measurements. They are simplified
// teaching bases (no darts, half pieces cut on the fold), meant to be adjusted in the editor.
import { type Vec } from './pattern-geometry';
import { type PatternPanel, createPanel } from './pattern-model';
import { setAllowance, toggleFold } from './pattern-operations';

export interface BodyMeasurements {
  bust: number;
  waist: number;
  hip: number;
  /** Waist to hip line. */
  hipDepth: number;
  skirtLength: number;
  /** Shoulder-neck point to waist, front. */
  bodiceLength: number;
  shoulder: number;
}

/** Brazilian size 40, rounded. */
export const defaultMeasurements: BodyMeasurements = {
  bust: 88,
  waist: 70,
  hip: 96,
  hipDepth: 20,
  skirtLength: 60,
  bodiceLength: 42,
  shoulder: 12,
};

/** Front of a straight skirt, half piece: centre front on the fold, 1 cm seams and a 3 cm hem. */
export function straightSkirtFront(m: BodyMeasurements, position: Vec): PatternPanel {
  const hipWidth = m.hip / 4 + 1;
  const waistWidth = m.waist / 4 + 1;
  const points: Vec[] = [
    { x: 0, y: 0 }, // centre front, waist
    { x: waistWidth, y: -1 }, // side, waist (raised 1 cm)
    { x: hipWidth, y: m.hipDepth }, // side, hip line
    { x: hipWidth, y: m.skirtLength }, // side, hem
    { x: 0, y: m.skirtLength }, // centre front, hem
  ];
  const curves: (Vec | null)[] = [
    { x: waistWidth * 0.55, y: 0.2 },
    { x: hipWidth + 0.2, y: m.hipDepth * 0.35 },
    null,
    null,
    null,
  ];
  let panel = createPanel('Saia — Frente', points, position, curves);
  panel = setAllowance(panel, 1);
  panel = setAllowance(panel, 3, 3);
  panel = toggleFold(panel, 4);
  panel = { ...panel, notches: [{ edge: 1, t: 0.98 }], cutQuantity: 1 };
  return panel;
}

/** Front bodice, half piece: neckline and armhole curves, centre front on the fold. */
export function basicBodiceFront(m: BodyMeasurements, position: Vec): PatternPanel {
  const chestWidth = m.bust / 4 + 1.5;
  const waistWidth = m.waist / 4 + 3;
  const neckWidth = 7;
  const neckDepth = 8;
  const shoulderDrop = 4.5;
  const armholeDepth = 21;
  const shoulderEnd = { x: neckWidth + m.shoulder * 0.97, y: shoulderDrop };
  const points: Vec[] = [
    { x: 0, y: neckDepth }, // centre front neck
    { x: neckWidth, y: 0 }, // side neck point
    shoulderEnd, // shoulder point
    { x: chestWidth, y: armholeDepth }, // underarm
    { x: waistWidth, y: m.bodiceLength }, // side waist
    { x: 0, y: m.bodiceLength }, // centre front waist
  ];
  const curves: (Vec | null)[] = [
    { x: neckWidth * 0.95, y: neckDepth * 0.95 },
    null,
    { x: shoulderEnd.x - 0.8, y: armholeDepth - 1 },
    null,
    null,
    null,
  ];
  let panel = createPanel('Corpo — Frente', points, position, curves);
  panel = setAllowance(panel, 1);
  panel = toggleFold(panel, 5);
  panel = { ...panel, notches: [{ edge: 2, t: 0.55 }] };
  return panel;
}
