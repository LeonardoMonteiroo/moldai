// Changes to a panel's seam allowances: the tool actions of Margem de Costura and the bookkeeping
// that keeps `allowances`, `allowanceEnd` and `allowanceFinish` aligned when edges are split,
// merged or mirrored. Each function returns a new panel.
import { type AllowanceFinish, type EdgeAllowance } from './pattern-allowance-outline';
import { type PatternPanel, edgeAllowance } from './pattern-model';

/** What one click of the tool applies: Inicial, Final (null = same as Inicial) and Acabamento. */
export interface AllowanceChoice {
  start: number;
  end: number | null;
  finish: AllowanceFinish;
}

type AllowanceArrays = Pick<PatternPanel, 'allowances' | 'allowanceEnd' | 'allowanceFinish'>;

const roundTenth = (amount: number) => Math.max(0, Math.round(amount * 10) / 10);

/** Sets one edge, or every edge when `edge` is undefined. The amounts are kept to a tenth of a cm. */
export function setEdgeAllowance(panel: PatternPanel, choice: AllowanceChoice, edge?: number): PatternPanel {
  const start = roundTenth(choice.start);
  const end = choice.end === null || roundTenth(choice.end) === start ? null : roundTenth(choice.end);
  const target = (i: number) => edge === undefined || i === edge;
  return {
    ...panel,
    allowances: panel.allowances.map((value, i) => (target(i) ? start : value)),
    allowanceEnd: panel.allowanceEnd.map((value, i) => (target(i) ? end : value)),
    allowanceFinish: panel.allowanceFinish.map((value, i) => (target(i) ? choice.finish : value)),
  };
}

/** "Aplicar costura em todo o painel": Inicial on every edge, at the same amount along each. */
export function applyAllowanceToWholePanel(panel: PatternPanel, start: number, finish: AllowanceFinish): PatternPanel {
  return setEdgeAllowance(panel, { start, end: null, finish });
}

/** "Remover somente a costura": zeroes every allowance and keeps the panel's shape. */
export function removeSewingAllowance(panel: PatternPanel): PatternPanel {
  return {
    ...panel,
    allowances: panel.allowances.map(() => 0),
    allowanceEnd: panel.allowanceEnd.map(() => null),
    sewingDotted: false,
  };
}

/** "Aplicar pontilhado ao painel". */
export function setSewingDotted(panel: PatternPanel, dotted: boolean): PatternPanel {
  return { ...panel, sewingDotted: dotted };
}

/** The allowance of an edge at `t` (0..1) of the way along it, in cm. */
export function allowanceAtFraction(panel: PatternPanel, edge: number, t: number): number {
  const { start, end } = edgeAllowance(panel, edge);
  return start + (end - start) * t;
}

/** The same edge walked the other way round: its start and end swap. */
export function reversedEdgeAllowance(panel: PatternPanel, edge: number): EdgeAllowance {
  const { start, end, finish } = edgeAllowance(panel, edge);
  return { start: end, end: start, finish };
}

/** Arrays from a list of edges, in the order given (an end equal to its start is stored as null). */
export function allowanceArraysOf(edges: readonly EdgeAllowance[]): AllowanceArrays {
  return {
    allowances: edges.map((e) => e.start),
    allowanceEnd: edges.map((e) => (e.end === e.start ? null : e.end)),
    allowanceFinish: edges.map((e) => e.finish),
  };
}

function allPanelEdges(panel: PatternPanel): EdgeAllowance[] {
  return panel.points.map((_, edge) => edgeAllowance(panel, edge));
}

const roundHundredth = (amount: number) => Math.round(amount * 100) / 100;

/**
 * Edge `edge` cut into pieces at the given `t` values (ascending, 0..1): each piece starts and
 * ends with the amount the whole edge had at those places, and keeps the finish.
 */
export function splitEdgeAllowances(panel: PatternPanel, edge: number, cuts: readonly number[]): AllowanceArrays {
  const bounds = [0, ...cuts, 1];
  const finish = edgeAllowance(panel, edge).finish;
  const pieces = bounds.slice(1).map((to, k): EdgeAllowance => ({
    start: roundHundredth(allowanceAtFraction(panel, edge, bounds[k])),
    end: roundHundredth(allowanceAtFraction(panel, edge, to)),
    finish,
  }));
  const edges = allPanelEdges(panel);
  return allowanceArraysOf([...edges.slice(0, edge), ...pieces, ...edges.slice(edge + 1)]);
}

/**
 * Removing point `index` joins edge index - 1 and edge `index` into one edge: it starts with the
 * first one's amount, ends with the second one's, and takes the first one's finish.
 */
export function mergeEdgeAllowancesAtPoint(panel: PatternPanel, index: number): AllowanceArrays {
  const n = panel.points.length;
  const before = (index - 1 + n) % n;
  const edges = allPanelEdges(panel);
  edges[before] = { start: edges[before].start, end: edges[index].end, finish: edges[before].finish };
  return allowanceArraysOf(edges.filter((_, edge) => edge !== index));
}
