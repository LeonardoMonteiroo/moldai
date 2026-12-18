// Alinhar Pontos on the table: every click on a point (of a panel or of a loose line) adds it to the
// list, the first one being the reference; clicking a picked point again takes it out. With two or more
// the "Aplicar" button of the options panel lines them up (tool-align-points.ts). Escape or another
// tool empties the list. The picked points show on the table as a preview: the reference in blue, the
// others in red.
import type { Vec } from './pattern-geometry';
import type { CadGesturePreview, CadPreviewPoint } from './cad-gesture-preview';
import type { CadPointerContext, CadPointerDown, CadPointerDrag } from './cad-pointer-context';
import { controlPointPosition, findNearestControlPoint } from './tool-align-pick';
import { togglePick } from './tool-align-points';

/** How close (screen pixels) a click must be to a point to pick it. */
const pointReachPx = 9;

export function downAlignPicksTool(ctx: CadPointerContext, down: CadPointerDown): CadPointerDrag | null {
  const found = findNearestControlPoint(ctx.state.doc(), down.world, pointReachPx / ctx.state.view().scale, { skipLocked: true });
  if (!found) return null;
  const { alignPicks } = ctx.state.settings;
  alignPicks.update((picks) => togglePick(picks, found.ref));
  ctx.discardOnToolChange(() => alignPicks.set([]));
  ctx.showPreview(pickedPointsPreview(ctx));
  return null;
}

/**
 * The preview of the picked points. `points` is a getter over the pick list and the document, so the
 * canvas redraws it when "Aplicar" empties the list or an undo moves a point, without any press.
 */
function pickedPointsPreview(ctx: CadPointerContext): CadGesturePreview {
  return {
    lines: [],
    get points(): CadPreviewPoint[] {
      const doc = ctx.state.doc();
      return ctx.state.settings.alignPicks().flatMap((ref, order) => {
        const at: Vec | null = controlPointPosition(doc, ref);
        return at ? [{ at, style: order === 0 ? ('ref' as const) : ('start' as const) }] : [];
      });
    },
  };
}
