// Unir Painéis: places one panel against another along the edges that will be sewn together.
import { type Vec, add, sub } from './pattern-geometry';
import { type PatternPanel, edgeEnds } from './pattern-model';
import { movePanel, rotatePanel } from './pattern-operations';

/** Turns smaller than this (in degrees) are skipped, so an already aligned panel is only moved. */
const noTurnDegrees = 1e-6;

/**
 * Turns and moves `moving` so the chord from its point `startIndex` to its point `endIndex` points
 * along `direction` and its start point sits on `targetStart` (table coordinates). Unir Painéis uses it
 * for the seam picked by control points; the mirroring, when needed, is done before.
 */
export function placePanelOnSeam(moving: PatternPanel, startIndex: number, endIndex: number, targetStart: Vec, direction: Vec): PatternPanel {
  const a = moving.points[startIndex];
  const b = moving.points[endIndex];
  const wanted = Math.atan2(direction.y, direction.x);
  const current = Math.atan2(b.y - a.y, b.x - a.x);
  const degrees = ((((wanted - current) * 180) / Math.PI) % 360 + 360) % 360;
  const turned = degrees < noTurnDegrees || 360 - degrees < noTurnDegrees ? moving : rotatePanel(moving, degrees);
  const start = add(turned.position, turned.points[startIndex]);
  return movePanel(turned, sub(targetStart, start));
}

/**
 * Turns and moves `moving` so its edge `movingEdge` lies on edge `fixedEdge` of `fixed`, the way two
 * pieces are sewn: the moving edge's start meets the fixed edge's end and both run in opposite
 * directions, which puts the moving panel on the outer side of the fixed edge. Curved edges are
 * lined up by their ends.
 */
export function joinPanelToEdge(fixed: PatternPanel, fixedEdge: number, moving: PatternPanel, movingEdge: number): PatternPanel {
  const target = edgeEnds(fixed, fixedEdge);
  const targetStart = add(fixed.position, target.a);
  const targetEnd = add(fixed.position, target.b);
  const source = edgeEnds(moving, movingEdge);
  const wanted = Math.atan2(targetStart.y - targetEnd.y, targetStart.x - targetEnd.x);
  const current = Math.atan2(source.b.y - source.a.y, source.b.x - source.a.x);
  const degrees = ((((wanted - current) * 180) / Math.PI) % 360 + 360) % 360;
  const turned = degrees < noTurnDegrees || 360 - degrees < noTurnDegrees ? moving : rotatePanel(moving, degrees);
  const start = add(turned.position, turned.points[movingEdge % turned.points.length]);
  return movePanel(turned, sub(targetEnd, start));
}
