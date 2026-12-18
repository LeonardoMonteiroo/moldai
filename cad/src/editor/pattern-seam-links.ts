import { distance } from './pattern-geometry';
import { type LinkedSeam, type PatternDocument, type PatternPanel, type SeamLink, edgeSamples, newId } from './pattern-model';
import { panelInSize } from './pattern-grading';
import { type SeamDirection, type SeamRef, joinGapLimitShare, seamEdges, sizesOf } from './tool-join-seam';

export type SeamTraversal = SeamRef & { direction: SeamDirection };

interface SeamMark {
  index: number;
  edgeOrder: number;
  t: number;
}

const epsilon = 1e-6;
const position = (mark: SeamMark) => mark.edgeOrder + mark.t;

/** Piques at the endpoints already coincide with the start and end of the seam. */
function seamMarks(seam: SeamTraversal, edges: number[]): SeamMark[] {
  const order = new Map(edges.map((edge, i) => [edge, i]));
  return seam.panel.notches.flatMap((notch, index) => {
    const edgeOrder = order.get(notch.edge);
    if (edgeOrder === undefined) return [];
    const t = seam.direction === 1 ? notch.t : 1 - notch.t;
    const mark = { index, edgeOrder, t };
    return position(mark) > epsilon && position(mark) < edges.length - epsilon ? [mark] : [];
  }).sort((a, b) => position(a) - position(b));
}

function traverse(seam: SeamTraversal) {
  const edges = seamEdges(seam.panel.points.length, seam.start, seam.end, seam.direction);
  return { edges, marks: seamMarks(seam, edges) };
}

export function seamLinkDraft(armhole: SeamTraversal, sleeve: SeamTraversal) {
  const a = traverse(armhole).marks;
  const b = traverse(sleeve).marks;
  const overlap = (marks: SeamMark[]) => marks.some((mark, i) => i > 0 && position(mark) - position(marks[i - 1]) < epsilon);
  const issue = a.length !== b.length ? 'A cava e a manga precisam ter o mesmo número de piques internos.'
    : overlap(a) || overlap(b) ? 'Há piques sobrepostos no trecho. Remova a marca duplicada antes de vincular.' : null;
  return { armholeMarks: a.map((mark) => mark.index), sleeveMarks: b.map((mark) => mark.index), issue };
}

function identifySeam(seam: SeamTraversal, markIndices: number[]): { panel: PatternPanel; ref: LinkedSeam } {
  const { panel, start, end, direction } = seam;
  const pointIds = panel.pointIds?.slice() ?? panel.points.map(() => null);
  const startId = pointIds[start] ??= newId('point');
  const endId = pointIds[end] ??= newId('point');
  const notches = panel.notches.slice();
  const notchIds = markIndices.map((i) => {
    const id = notches[i].id ?? newId('notch');
    notches[i] = { ...notches[i], id };
    return id;
  });
  return { panel: { ...panel, pointIds, notches }, ref: { panelId: panel.id, startId, endId, direction, notchIds } };
}

const samePath = (a: LinkedSeam, b: LinkedSeam) => a.panelId === b.panelId && a.startId === b.startId && a.endId === b.endId && a.direction === b.direction;
const sameMarks = (a: string[], b: string[]) => a.length === b.length && a.every((id, i) => id === b[i]);

export function saveSeamLink(doc: PatternDocument, armhole: SeamTraversal, sleeve: SeamTraversal): PatternDocument | null {
  const draft = seamLinkDraft(armhole, sleeve);
  if (draft.issue || armhole.panel.id === sleeve.panel.id) return null;
  const a = identifySeam(armhole, draft.armholeMarks);
  const b = identifySeam(sleeve, draft.sleeveMarks);
  const links = doc.seamLinks ?? [];
  const previous = links.find((link) => samePath(link.armhole, a.ref) && samePath(link.sleeve, b.ref));
  const keepEase = previous && sameMarks(previous.armhole.notchIds, a.ref.notchIds) && sameMarks(previous.sleeve.notchIds, b.ref.notchIds);
  const link: SeamLink = {
    id: previous?.id ?? newId('seam'), armhole: a.ref, sleeve: b.ref,
    easeMm: keepEase ? previous.easeMm : Array.from({ length: a.ref.notchIds.length + 1 }, () => 0),
  };
  return {
    ...doc,
    panels: doc.panels.map((panel) => panel.id === a.panel.id ? a.panel : panel.id === b.panel.id ? b.panel : panel),
    seamLinks: previous ? links.map((saved) => saved.id === previous.id ? link : saved) : [...links, link],
  };
}

function resolveLinkedSeam(panel: PatternPanel | undefined, ref: LinkedSeam): SeamTraversal | null {
  const start = panel?.pointIds?.indexOf(ref.startId) ?? -1;
  const end = panel?.pointIds?.indexOf(ref.endId) ?? -1;
  return panel && start >= 0 && end >= 0 && start !== end && start < panel.points.length && end < panel.points.length
    ? { panel, start, end, direction: ref.direction } : null;
}

/** Walk the graded sewing line. Interpolate by curve parameter within each sampled segment. */
function intervalsMm(panel: PatternPanel, seam: SeamTraversal, edges: number[], marks: SeamMark[]): number[] {
  let length = 0;
  let markIndex = 0;
  const stations = [0];
  edges.forEach((edge, edgeOrder) => {
    const samples = edgeSamples(panel, edge);
    if (seam.direction === -1) samples.reverse();
    const cumulative = [0];
    for (let i = 1; i < samples.length; i++) cumulative.push(cumulative[i - 1] + distance(samples[i - 1], samples[i]));
    const segments = samples.length - 1;
    while (marks[markIndex]?.edgeOrder === edgeOrder) {
      const step = marks[markIndex++].t * segments;
      const i = Math.floor(step);
      const from = cumulative[i];
      stations.push(length + from + (step - i) * ((cumulative[i + 1] ?? from) - from));
    }
    length += cumulative[segments];
  });
  stations.push(length);
  return stations.slice(1).map((at, i) => (at - stations[i]) * 10);
}

function compare(armholeMm: number, sleeveMm: number, easeMm: number) {
  const actualMm = sleeveMm - armholeMm;
  const residualMm = actualMm - easeMm;
  const limitMm = Math.min(armholeMm, sleeveMm) * joinGapLimitShare;
  const ok = limitMm > 0 && Math.abs(residualMm) <= limitMm + epsilon;
  return { armholeMm, sleeveMm, actualMm, residualMm, limitMm, ok };
}

export function seamLinkReport(doc: PatternDocument, link: SeamLink) {
  const aPanel = doc.panels.find((panel) => panel.id === link.armhole.panelId);
  const bPanel = doc.panels.find((panel) => panel.id === link.sleeve.panelId);
  const title = `${aPanel?.name ?? 'Cava ausente'} / ${bPanel?.name ?? 'Manga ausente'}`;
  const armhole = resolveLinkedSeam(aPanel, link.armhole);
  const sleeve = resolveLinkedSeam(bPanel, link.sleeve);
  if (!armhole || !sleeve) return { title, rows: [], issue: 'Uma peça ou um extremo do trecho foi removido. Selecione as costuras novamente.' };
  const a = traverse(armhole);
  const b = traverse(sleeve);
  const marksOf = (seam: SeamTraversal, marks: SeamMark[]) => marks.map((mark) => seam.panel.notches[mark.index].id ?? '');
  if (!sameMarks(link.armhole.notchIds, marksOf(armhole, a.marks)) || !sameMarks(link.sleeve.notchIds, marksOf(sleeve, b.marks))) {
    return { title, rows: [], issue: 'Os piques do trecho mudaram. Confira as marcas e vincule novamente.' };
  }
  const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
  const rows = sizesOf(doc).map(({ name, index }) => {
    const armholeMm = intervalsMm(panelInSize(armhole.panel, index, doc.baseSize), armhole, a.edges, a.marks);
    const sleeveMm = intervalsMm(panelInSize(sleeve.panel, index, doc.baseSize), sleeve, b.edges, b.marks);
    const intervals = link.easeMm.map((ease, i) => compare(armholeMm[i], sleeveMm[i], ease));
    const total = compare(sum(armholeMm), sum(sleeveMm), sum(link.easeMm));
    return { name, total, intervals, ok: total.ok && intervals.every((interval) => interval.ok) };
  });
  return { title, rows, issue: null };
}
