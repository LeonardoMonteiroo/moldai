// Unir Painéis, pure part: the seam picked on each panel, its length in every size of the grade, the
// "afastamento" (gap) validation and where the second panel lands. No Angular, no pointer.
//
// A seam is a chain of consecutive control points of one panel, from a start point to an end point.
// The chain runs in the shorter of the two ways round the outline (measured in the base size; a tie
// goes to ascending point order), so picking "the wrong end first" never wraps around the whole panel.
// The second panel's start point is sewn to the first panel's start point, end to end.
import { type Vec, add, distance, normalize, polylineLength, scale, signedArea, sub } from './pattern-geometry';
import { type PatternDocument, type PatternPanel, edgeSamples, sewingOutline } from './pattern-model';
import { flipPanel } from './pattern-operations';
import { panelInSize } from './pattern-grading';
import { placePanelOnSeam } from './tool-join';

export type JoinAlignment = 'start' | 'center' | 'end';
export type SeamDirection = 1 | -1;

/** Share of the seam length the two seams may differ by ("Limite (1%)"). */
export const joinGapLimitShare = 0.01;
const cmToMm = 10;
/** Rounding slack, so a gap exactly on the limit is not refused by floating point noise. */
const gapTolerance = 1e-6;

/** A seam under construction: `end` is null until the second point is clicked. */
export interface JoinSeamPick {
  panelId: string;
  start: number;
  end: number | null;
}

export interface JoinPlan {
  first: JoinSeamPick | null;
  second: JoinSeamPick | null;
}

export const emptyJoinPlan: JoinPlan = { first: null, second: null };

/** A finished seam on a panel of the document. */
export interface SeamRef {
  panel: PatternPanel;
  start: number;
  end: number;
}

export interface ResolvedJoin {
  first: SeamRef;
  second: SeamRef;
}

/** The plan after a click on control point `index` of `panelId`; clicks that mean nothing leave it as it is. */
export function advanceJoinPlan(plan: JoinPlan, panelId: string, index: number): JoinPlan {
  const { first, second } = plan;
  const startOver: JoinPlan = { first: { panelId, start: index, end: null }, second: null };
  if (!first) return startOver;
  if (first.end === null) {
    if (panelId !== first.panelId) return startOver;
    return index === first.start ? plan : { first: { ...first, end: index }, second: null };
  }
  if (!second) {
    if (panelId === first.panelId) return startOver;
    return { first, second: { panelId, start: index, end: null } };
  }
  if (second.end === null) {
    if (panelId === first.panelId) return startOver;
    if (panelId !== second.panelId) return { first, second: { panelId, start: index, end: null } };
    return index === second.start ? plan : { first, second: { ...second, end: index } };
  }
  return startOver;
}

/** The seam of a pick, when its panel still exists, both points exist and the end is chosen. */
export function resolveSeam(doc: Pick<PatternDocument, 'panels'>, pick: JoinSeamPick | null): SeamRef | null {
  if (!pick || pick.end === null) return null;
  const panel = doc.panels.find((p) => p.id === pick.panelId);
  const count = panel?.points.length ?? 0;
  if (!panel || pick.start >= count || pick.end >= count || pick.start === pick.end) return null;
  return { panel, start: pick.start, end: pick.end };
}

export function resolveCompleteJoin(doc: Pick<PatternDocument, 'panels'>, plan: JoinPlan): ResolvedJoin | null {
  const first = resolveSeam(doc, plan.first);
  const second = resolveSeam(doc, plan.second);
  return first && second && first.panel.id !== second.panel.id ? { first, second } : null;
}

/**
 * Points of the outline from `start` to `end`, curved edges sampled, relative to the panel.
 * Direction 1 follows the point order, -1 goes the other way round.
 */
export function seamEdges(n: number, start: number, end: number, direction: SeamDirection): number[] {
  const edges: number[] = [];
  let at = start;
  for (let steps = 0; at !== end && steps < n; steps++) {
    edges.push(direction === 1 ? at : (at - 1 + n) % n);
    at = (at + direction + n) % n;
  }
  return edges;
}

export function seamPath(panel: PatternPanel, start: number, end: number, direction: SeamDirection): Vec[] {
  const path: Vec[] = [];
  for (const edge of seamEdges(panel.points.length, start, end, direction)) {
    const samples = edgeSamples(panel, edge);
    const along = direction === 1 ? samples : [...samples].reverse();
    path.push(...(path.length ? along.slice(1) : along));
  }
  return path.length ? path : [panel.points[start]];
}

/** The shorter way round from `start` to `end` on this panel (ascending order on a tie). */
export function seamDirection(panel: PatternPanel, start: number, end: number): SeamDirection {
  const ascending = polylineLength(seamPath(panel, start, end, 1));
  const descending = polylineLength(seamPath(panel, start, end, -1));
  return descending < ascending - gapTolerance ? -1 : 1;
}

/** Length of the seam in cm, on the panel as given. */
export function seamLengthCm(seam: SeamRef, direction: SeamDirection): number {
  return polylineLength(seamPath(seam.panel, seam.start, seam.end, direction));
}

/** One line of "Afastamento por tamanho". */
export interface JoinSizeRow {
  size: string;
  firstLengthCm: number;
  secondLengthCm: number;
  gapMm: number;
  /** "Limite (1%)": 1% of the shorter seam of this size. */
  limitMm: number;
  withinLimit: boolean;
}

export interface JoinReport {
  rows: JoinSizeRow[];
  /** First size whose seams do not match, or null. */
  failingSize: string | null;
  /** What the sidebar shows when "Unir" is disabled; null when it is enabled. */
  message: string | null;
  canJoin: boolean;
  /** The second panel has to be mirrored to be sewn face to face with the first. */
  mirrored: boolean;
  /** Seam lengths on the base size, for the "Painel 1 / Painel 2" lines. */
  baseFirstLengthCm: number;
  baseSecondLengthCm: number;
}

export const lockedSecondPanelMessage = 'O segundo painel está travado. Destrave na lista de Painéis.';

export function seamMismatchMessage(size: string): string {
  return `As linhas de costura não batem no tamanho ${size}. Confira os painéis ou escolha outros pontos.`;
}

/** Sizes of the grade as [name, index]; a molde "Sem grade" has only its base drawing. */
export function sizesOf(doc: Pick<PatternDocument, 'sizes' | 'baseSize'>): { name: string; index: number }[] {
  if (doc.sizes.length === 0) return [{ name: 'Base', index: doc.baseSize }];
  return doc.sizes.map((name, index) => ({ name, index }));
}

/**
 * Afastamento = |length of seam 1 - length of seam 2| in each size, in mm, against 1% of the shorter
 * seam. The way round each seam takes is the one of the base size, so every size measures the same chain.
 */
export function joinReport(doc: Pick<PatternDocument, 'sizes' | 'baseSize'>, join: ResolvedJoin): JoinReport {
  const { first, second } = join;
  const firstDirection = seamDirection(first.panel, first.start, first.end);
  const secondDirection = seamDirection(second.panel, second.start, second.end);
  const rows = sizesOf(doc).map(({ name, index }): JoinSizeRow => {
    const a = seamLengthCm({ ...first, panel: panelInSize(first.panel, index, doc.baseSize) }, firstDirection);
    const b = seamLengthCm({ ...second, panel: panelInSize(second.panel, index, doc.baseSize) }, secondDirection);
    const gapMm = Math.abs(a - b) * cmToMm;
    const limitMm = Math.min(a, b) * cmToMm * joinGapLimitShare;
    return { size: name, firstLengthCm: a, secondLengthCm: b, gapMm, limitMm, withinLimit: gapMm <= limitMm + gapTolerance };
  });
  const failing = rows.find((row) => !row.withinLimit) ?? null;
  const message = failing ? seamMismatchMessage(failing.size) : second.panel.locked ? lockedSecondPanelMessage : null;
  const base = rows[doc.sizes.length === 0 ? 0 : doc.baseSize] ?? rows[0];
  return {
    rows,
    failingSize: failing?.size ?? null,
    message,
    canJoin: message === null,
    mirrored: needsMirror(first, firstDirection, second, secondDirection),
    baseFirstLengthCm: base.firstLengthCm,
    baseSecondLengthCm: base.secondLengthCm,
  };
}

/** +1 or -1: which side of its seam (walked start to end) the inside of the panel lies on. */
function interiorSide(seam: SeamRef, direction: SeamDirection): number {
  const winding = signedArea(sewingOutline(seam.panel).points) > 0 ? 1 : -1;
  return winding * direction;
}

/**
 * Two panels are sewn face to face when their insides lie on opposite sides of the seam. When both
 * sit on the same side, the second one has to be mirrored first.
 */
export function needsMirror(first: SeamRef, firstDirection: SeamDirection, second: SeamRef, secondDirection: SeamDirection): boolean {
  return interiorSide(first, firstDirection) === interiorSide(second, secondDirection);
}

/** "Início / Centro / Fim": how far the shorter seam starts from the start of the longer one, in cm. */
export function shorterSeamOffsetCm(firstLengthCm: number, secondLengthCm: number, alignment: JoinAlignment): number {
  const difference = Math.abs(firstLengthCm - secondLengthCm);
  if (alignment === 'center') return difference / 2;
  return alignment === 'end' ? difference : 0;
}

/**
 * How far along the first seam (from its start) the second seam's start lands, in cm. Negative when
 * the first seam is the shorter one and sits inside the second.
 */
export function secondSeamStartCm(firstLengthCm: number, secondLengthCm: number, alignment: JoinAlignment): number {
  const offset = shorterSeamOffsetCm(firstLengthCm, secondLengthCm, alignment);
  return secondLengthCm <= firstLengthCm ? offset : -offset;
}

export interface PlacedSecondPanel {
  panel: PatternPanel;
  mirrored: boolean;
}

/**
 * The second panel moved (and mirrored when needed) so its seam lies on the first panel's seam, in the
 * base size. Both seams are lined up chord to chord, shifted by the chosen alignment.
 */
export function placeSecondPanel(join: ResolvedJoin, alignment: JoinAlignment): PlacedSecondPanel {
  const { first, second } = join;
  const firstDirection = seamDirection(first.panel, first.start, first.end);
  const secondDirection = seamDirection(second.panel, second.start, second.end);
  const mirrored = needsMirror(first, firstDirection, second, secondDirection);
  const moving = mirrored ? flipPanel(second.panel, 'horizontal') : second.panel;
  const start = add(first.panel.position, first.panel.points[first.start]);
  const end = add(first.panel.position, first.panel.points[first.end]);
  const along = normalize(sub(end, start));
  const shift = secondSeamStartCm(seamLengthCm(first, firstDirection), seamLengthCm(second, secondDirection), alignment);
  const anchor = add(start, scale(along, shift));
  const chord = distance(start, end) === 0 ? { x: 1, y: 0 } : along;
  return { panel: placePanelOnSeam(moving, second.start, second.end, anchor, chord), mirrored };
}
