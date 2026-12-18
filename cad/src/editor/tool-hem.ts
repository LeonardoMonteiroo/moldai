// Bainha: an edge gets an allowance deep enough for every fold of the hem (Largura x Dobras), and
// optionally notches on the side seams marking each fold line. Other edges keep their allowances.
import { type PatternPanel, edgeLength } from './pattern-model';
import { addNotch, setAllowance } from './pattern-operations';

export interface HemOptions {
  /** Width of each fold, in cm. */
  hemCm: number;
  folds: number;
  notches: boolean;
}

/** Two notches closer than this (as a fraction of the edge) count as the same notch. */
const sameNotchT = 0.005;

export function applyHem(panel: PatternPanel, edge: number, options: HemOptions): PatternPanel {
  const folds = Math.max(1, Math.round(options.folds));
  let result = setAllowance(panel, options.hemCm * folds, edge);
  if (!options.notches || options.hemCm <= 0) return result;
  // Each fold line crosses both side seams one fold width further from the hem line. Notches live
  // on the sewing line, so they are placed there, measured from the hem's corners.
  const n = panel.points.length;
  const before = (edge - 1 + n) % n;
  const after = (edge + 1) % n;
  for (let fold = 1; fold <= folds; fold++) {
    result = addNotchAtDistance(result, before, options.hemCm * fold, 'fromEnd');
    if (after !== before) result = addNotchAtDistance(result, after, options.hemCm * fold, 'fromStart');
  }
  return result;
}

function addNotchAtDistance(panel: PatternPanel, edge: number, distanceCm: number, from: 'fromStart' | 'fromEnd'): PatternPanel {
  const length = edgeLength(panel, edge);
  if (length <= distanceCm) return panel;
  const t = from === 'fromStart' ? distanceCm / length : 1 - distanceCm / length;
  const exists = panel.notches.some((notch) => notch.edge === edge && Math.abs(notch.t - t) < sameNotchT);
  return exists ? panel : addNotch(panel, edge, t);
}
