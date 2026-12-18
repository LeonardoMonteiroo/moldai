// Panel changes behind the top bar buttons (Suavizar Curvas, Reorganizar Painéis) and
// the clipboard (⌘C / ⌘X / ⌘V). Plain functions that return new objects, so each step can be undone.
import { roundVec } from './pattern-geometry';
import { type PatternDocument, type PatternPanel, newId, panelTableBounds } from './pattern-model';

/** Space left between panels by "Reorganizar Painéis", in cm. */
export const arrangeGapCm = 5;
/** How far a pasted copy lands from the panel it was copied from, in cm (so it never hides it). */
export const pasteOffsetCm = 5;

/**
 * Suavizar Curvas: every curved edge becomes a symmetric arc. The control point moves onto the
 * perpendicular through the middle of the edge, keeping how far the curve bulges out of it.
 * Straight edges stay straight.
 */
export function smoothPanelCurves(panel: PatternPanel): PatternPanel {
  const n = panel.points.length;
  const curves = panel.curves.map((control, edge) => {
    if (!control) return null;
    const a = panel.points[edge];
    const b = panel.points[(edge + 1) % n];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const chord = Math.hypot(dx, dy);
    if (chord === 0) return control;
    const normal = { x: -dy / chord, y: dx / chord };
    const bulge = (control.x - a.x) * normal.x + (control.y - a.y) * normal.y;
    const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    return roundVec({ x: middle.x + normal.x * bulge, y: middle.y + normal.y * bulge });
  });
  return { ...panel, curves };
}

/** What the top bar calls the flip: "vertical" (⌘K) swaps left and right, "horizontal" (⌘L) swaps top and bottom. */
export type TopbarFlip = 'horizontal' | 'vertical';

/**
 * The direction flipPanel and flipLine take for a top bar flip. They name the swap ("horizontal" = left
 * and right trade places); the top bar names the axis of the mirror, so the two words are opposite.
 */
export function mirrorDirectionFor(flip: TopbarFlip): TopbarFlip {
  return flip === 'vertical' ? 'horizontal' : 'vertical';
}

/** Where the shelf packing puts the top-left corner of a panel's cutting bounds, in cm on the table. */
interface Slot {
  x: number;
  y: number;
}

/**
 * Reorganizar Painéis: packs the panels in rows ("shelves") the width of the print sheet, largest
 * first (by cutting-line area, then width, then list order), each into the first row it fits, starting at
 * the sheet corner (0, 0), with `arrangeGapCm` between cutting lines. A panel wider than the sheet gets a
 * row of its own and sticks out. Locked panels stay where they are. Pure and deterministic, so the same molde always lands the same.
 */
export function arrangePanelsOnSheet(doc: PatternDocument, sheetWidthCm: number): PatternDocument {
  const movable = doc.panels.map((panel, index) => ({ panel, index, box: panelTableBounds(panel) })).filter(({ panel }) => !panel.locked);
  if (!movable.length) return doc;
  const size = (item: (typeof movable)[number]) => ({ width: item.box.maxX - item.box.minX, height: item.box.maxY - item.box.minY });
  const order = [...movable].sort((p, q) => {
    const a = size(p);
    const b = size(q);
    return b.width * b.height - a.width * a.height || b.width - a.width || p.index - q.index;
  });
  const slots = new Map<string, Slot>();
  // A shelf is a row: its top, its height (set by the first panel put on it) and how far it is filled.
  const shelves: { y: number; height: number; filled: number }[] = [];
  for (const item of order) {
    const { width, height } = size(item);
    // First shelf with room for the panel's width and no taller than the shelf; else a new shelf below.
    let shelf = shelves.find((candidate) => height <= candidate.height && (candidate.filled === 0 || candidate.filled + width <= sheetWidthCm));
    if (!shelf) {
      const last = shelves[shelves.length - 1];
      shelf = { y: last ? last.y + last.height + arrangeGapCm : 0, height, filled: 0 };
      shelves.push(shelf);
    }
    slots.set(item.panel.id, { x: shelf.filled, y: shelf.y });
    shelf.filled += width + arrangeGapCm;
  }
  const panels = doc.panels.map((panel) => {
    const slot = slots.get(panel.id);
    if (!slot) return panel;
    const box = movable.find((item) => item.panel.id === panel.id)!.box;
    return { ...panel, position: roundVec({ x: panel.position.x + slot.x - box.minX, y: panel.position.y + slot.y - box.minY }) };
  });
  return { ...doc, panels };
}

/** ⌘V: copies of the clipboard panels with new ids, `pasteOffsetCm` down and to the right. */
export function pastedPanels(clipboard: readonly PatternPanel[]): PatternPanel[] {
  return clipboard.map((panel) => ({
    ...panel,
    id: newId('panel'),
    position: roundVec({ x: panel.position.x + pasteOffsetCm, y: panel.position.y + pasteOffsetCm }),
  }));
}

/**
 * ⌘→ / ⌘←: the next (step 1) or previous (step -1) panel in document order, wrapping around and
 * skipping hidden panels. Nothing selected yet: starts at the first (or last) visible panel.
 */
export function neighbourPanelId(panels: readonly PatternPanel[], currentId: string | null, step: 1 | -1): string | null {
  const count = panels.length;
  const index = panels.findIndex((panel) => panel.id === currentId);
  const start = index < 0 ? (step === 1 ? -1 : 0) : index;
  for (let offset = 1; offset <= count; offset++) {
    const candidate = panels[(((start + step * offset) % count) + count) % count];
    if (!candidate.hidden) return candidate.id;
  }
  return null;
}

export interface TransformModes {
  rotate: boolean;
  resize: boolean;
}

/** Rotacionar and Redimensionar are exclusive toggles: turning one on turns the other off. */
export function toggleTransformMode(modes: TransformModes, toggled: keyof TransformModes): TransformModes {
  const on = !modes[toggled];
  return { rotate: toggled === 'rotate' && on, resize: toggled === 'resize' && on };
}
