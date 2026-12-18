// Unir Painéis: what the canvas shows while the seam is being picked (see cad-gesture-preview.ts).
// Seam 1 in orange with red ends, then the second panel's start point and its candidate end points,
// then the second panel snapped against the first.
import type { CadGesturePreview, CadPreviewLine, CadPreviewPoint } from './cad-gesture-preview';
import type { PatternDocument, PatternPanel } from './pattern-model';
import { pointOnEdge, sewingOutline, toTable } from './pattern-model';
import { type SeamTraversal, seamLinkDraft } from './pattern-seam-links';
import {
  type JoinAlignment,
  type JoinPlan,
  type SeamRef,
  placeSecondPanel,
  resolveCompleteJoin,
  resolveSeam,
  seamDirection,
  seamPath,
} from './tool-join-seam';

function seamLine(seam: SeamRef, direction = seamDirection(seam.panel, seam.start, seam.end)): CadPreviewLine {
  const path = seamPath(seam.panel, seam.start, seam.end, direction);
  return { points: toTable(seam.panel, path), style: 'edge' };
}

function endPoints(seam: SeamRef): CadPreviewPoint[] {
  const at = (index: number) => toTable(seam.panel, [seam.panel.points[index]])[0];
  return [
    { at: at(seam.start), style: 'start' },
    { at: at(seam.end), style: 'end' },
  ];
}

function pointOf(panel: PatternPanel, index: number) {
  return toTable(panel, [panel.points[index]])[0];
}

/** The preview for the current plan, or null while nothing is picked. */
export function joinPreview(doc: Pick<PatternDocument, 'panels'>, plan: JoinPlan, alignment: JoinAlignment, link: { armhole: SeamTraversal; sleeve: SeamTraversal } | null = null): CadGesturePreview | null {
  if (link) {
    const { armhole, sleeve } = link;
    const draft = seamLinkDraft(armhole, sleeve);
    const labels = (seam: SeamRef, indices: number[]) => indices.map((index, i) => {
      const notch = seam.panel.notches[index];
      return { at: toTable(seam.panel, [pointOnEdge(seam.panel, notch.edge, notch.t)])[0], text: String(i + 1) };
    });
    return {
      lines: [seamLine(armhole, armhole.direction), seamLine(sleeve, sleeve.direction)],
      points: [...endPoints(armhole), ...endPoints(sleeve)],
      labels: [...labels(armhole, draft.armholeMarks), ...labels(sleeve, draft.sleeveMarks)],
    };
  }
  const firstPanel = doc.panels.find((p) => p.id === plan.first?.panelId);
  if (!plan.first || !firstPanel || plan.first.start >= firstPanel.points.length) return null;
  const firstSeam = resolveSeam(doc, plan.first);
  if (!firstSeam) return { lines: [], points: [{ at: pointOf(firstPanel, plan.first.start), style: 'start' }] };
  const lines: CadPreviewLine[] = [seamLine(firstSeam)];
  const points = endPoints(firstSeam);
  const join = resolveCompleteJoin(doc, plan);
  if (join) {
    const placed = placeSecondPanel(join, alignment).panel;
    const seam: SeamRef = { panel: placed, start: join.second.start, end: join.second.end };
    lines.push({ points: toTable(placed, sewingOutline(placed).points), style: 'result', closed: true });
    lines.push(seamLine(seam));
    return { lines, points };
  }
  const secondPanel = doc.panels.find((p) => p.id === plan.second?.panelId);
  if (!plan.second || !secondPanel || plan.second.start >= secondPanel.points.length) return { lines, points };
  secondPanel.points.forEach((_, index) => {
    if (index !== plan.second!.start) points.push({ at: pointOf(secondPanel, index), style: 'candidate' });
  });
  points.push({ at: pointOf(secondPanel, plan.second.start), style: 'start' });
  return { lines, points };
}
