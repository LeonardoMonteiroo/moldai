// The L / A / X / Y box over several panels picked together (Shift + clique): the numbers describe the
// rectangle that encloses all of them, as in the original. L and A are that rectangle's size, X and Y its
// top-left corner. Editing X / Y moves every panel by the same distance; editing L / A scales every panel
// around that corner. Same measuring basis as the single-panel box (the cutting line, see panel-transform.ts),
// so one panel alone reads the same numbers. Plain functions, no Angular, so they can be tested headless.
import { roundVec } from './pattern-geometry';
import { type PatternDocument, type PatternPanel } from './pattern-model';
import { type PanelBox, type TransformField, type TransformMode, panelBox, placePanelAt, scalePanel } from './panel-transform';

/** The box shows two decimals, so refining the factor stops once the size is within half a hundredth of a cm. */
const shownPrecisionCm = 0.005;
const maxRefinements = 4;

/** The rectangle enclosing the cutting lines of all `panels`; null when there are none. */
export function selectionBox(panels: readonly PatternPanel[]): PanelBox | null {
  if (panels.length === 0) return null;
  const boxes = panels.map(panelBox);
  const minX = Math.min(...boxes.map((b) => b.x));
  const minY = Math.min(...boxes.map((b) => b.y));
  const maxX = Math.max(...boxes.map((b) => b.x + b.width));
  const maxY = Math.max(...boxes.map((b) => b.y + b.height));
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

/** Moves the whole set so its enclosing rectangle's top-left corner lands on (x, y); every panel shifts by the same distance. */
export function moveSelectionTo(panels: readonly PatternPanel[], x: number, y: number): PatternPanel[] {
  const box = selectionBox(panels);
  if (!box) return [...panels];
  const dx = x - box.x;
  const dy = y - box.y;
  return panels.map((panel) => ({ ...panel, position: roundVec({ x: panel.position.x + dx, y: panel.position.y + dy }) }));
}

/** Scales every panel by kx / ky as if the set were one drawing: sizes change and gaps change with them, the set's top-left corner stays. */
function scaleSelection(panels: readonly PatternPanel[], origin: PanelBox, kx: number, ky: number): PatternPanel[] {
  return panels.map((panel) => {
    const corner = panelBox(panel);
    const scaled = scalePanel(panel, kx, ky);
    return placePanelAt(scaled, origin.x + (corner.x - origin.x) * kx, origin.y + (corner.y - origin.y) * ky);
  });
}

/**
 * Resizes the set so its enclosing rectangle measures `size.width` / `size.height` cm (leave one out to keep it).
 * With keepProportion the other side follows by the same factor. The seam allowance does not stretch, so the
 * factor is refined a few times until the rectangle reads the wanted size. Returns the same panels when the
 * target is not positive or already matches.
 */
export function resizeSelectionTo(
  panels: readonly PatternPanel[],
  size: { width?: number; height?: number },
  keepProportion = false,
): PatternPanel[] {
  const start = selectionBox(panels);
  const wantsWidth = size.width !== undefined && size.width > 0;
  const wantsHeight = size.height !== undefined && size.height > 0;
  if (!start || (!wantsWidth && !wantsHeight) || start.width < 1e-6 || start.height < 1e-6) return [...panels];
  let current: PatternPanel[] = [...panels];
  for (let attempt = 0; attempt < maxRefinements; attempt++) {
    const box = selectionBox(current)!;
    const kx = wantsWidth ? size.width! / box.width : null;
    const ky = wantsHeight ? size.height! / box.height : null;
    const offBy = Math.max(kx === null ? 0 : Math.abs(box.width - size.width!), ky === null ? 0 : Math.abs(box.height - size.height!));
    if (offBy < shownPrecisionCm) break;
    const same = keepProportion ? (kx ?? ky)! : null;
    current = scaleSelection(current, start, same ?? kx ?? 1, same ?? ky ?? 1);
  }
  return current;
}

/** Compared at the shown precision (two decimals), so leaving a field untouched adds no undo step. */
const sameShown = (a: number, b: number) => Math.abs(a - b) < 0.005;

/**
 * What typing `value` in L / A / X / Y does to the panels `panelIds` of the document: one new document, so the
 * whole change is a single undo step. In %, 100 is the set's size right now. Returns the same document when nothing changes.
 */
export function applyMultiTransformField(
  doc: PatternDocument,
  panelIds: readonly string[],
  field: TransformField,
  value: number,
  mode: TransformMode,
): PatternDocument {
  const chosen = doc.panels.filter((panel) => panelIds.includes(panel.id));
  const box = selectionBox(chosen);
  if (!box) return doc;
  let moved: PatternPanel[];
  if (field === 'x' || field === 'y') {
    if (sameShown(value, box[field])) return doc;
    moved = moveSelectionTo(chosen, field === 'x' ? value : box.x, field === 'y' ? value : box.y);
  } else {
    if (!(value > 0)) return doc;
    if (mode.percent ? sameShown(value, 100) : sameShown(value, box[field])) return doc;
    const target = mode.percent ? (box[field] * value) / 100 : value;
    moved = resizeSelectionTo(chosen, field === 'width' ? { width: target } : { height: target }, mode.keepProportion);
  }
  const byId = new Map(moved.map((panel) => [panel.id, panel]));
  return { ...doc, panels: doc.panels.map((panel) => byId.get(panel.id) ?? panel) };
}
