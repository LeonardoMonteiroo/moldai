// Pure math of the table view (zoom, pan, fit). No Angular and no clock, so each rule is tested in
// cad-view-math.test.ts. EditorStateService and CadCommandsService only apply the results.
import type { Bounds, Vec } from './pattern-geometry';
import type { CadView } from './editor-state.service';

/**
 * Screen pixels per cm at "100%". The original's rulers show 10 cm every 100 px at 100%, so a 100 cm
 * sheet is 1000 px wide there; with the real-size value (37.8) every piece looked four times larger.
 */
export const pixelsPerCmAt100 = 10;

/** Zoom limits of the original's zoom list: 1% to 500%. */
export const minZoomPercent = 1;
export const maxZoomPercent = 500;

/** The zoom list of the top bar, in %: ascending and never above `maxZoomPercent`. */
export const cadZoomChoices: readonly number[] = [1, 2, 3, 5, 10, 20, 30, 40, 50, 75, 100, 125, 150, 200, 250, 300, 350, 400, 450, 500];

/** What ⌘→ / ⌘← zoom to when they centre a panel ("vai a 150%" in the original). */
export const panelFocusZoomPercent = 150;

/** The "+" and "−" buttons move the zoom by this many percentage points, as in the original. */
export const zoomButtonStepPercent = 25;

/** Space kept around the sheet by "Centraliza a folha na melhor escala", in screen pixels. */
export const fitSheetMarginPx = 24;

export interface ViewportSize {
  width: number;
  height: number;
}

export function clampScale(scale: number): number {
  return Math.min(Math.max(scale, scaleOfPercent(minZoomPercent)), scaleOfPercent(maxZoomPercent));
}

export function scaleOfPercent(percent: number): number {
  return (pixelsPerCmAt100 * percent) / 100;
}

/** Zooms by `factor` keeping the table point under `anchor` (screen pixels) where it is. */
export function zoomViewAt(view: CadView, factor: number, anchor: Vec): CadView {
  const scale = clampScale(view.scale * factor);
  const k = scale / view.scale;
  return { scale, x: anchor.x - (anchor.x - view.x) * k, y: anchor.y - (anchor.y - view.y) * k };
}

export function panViewBy(view: CadView, dx: number, dy: number): CadView {
  return { ...view, x: view.x + dx, y: view.y + dy };
}

/** Middle mouse button (1) or Space + drag moves the view instead of using the tool. */
export function isPanGesture(button: number, spaceHeld: boolean): boolean {
  return button === 1 || spaceHeld;
}

const wheelPixelsPerLine = 16;
const wheelPixelsPerPage = 400;
/** One mouse-wheel notch is about 100 px of delta: this makes it a ~14% zoom step. */
const wheelZoomPerPixel = 0.0015;
/** Trackpad pinch arrives as a wheel event with Ctrl held and small deltas, so it needs a bigger gain. */
const pinchZoomPerPixel = 0.01;
const maxWheelDeltaPx = 400;

/** Zoom factor of one wheel event: scrolling up (negative delta) zooms in. */
export function wheelZoomFactor(deltaY: number, deltaMode: number, pinch: boolean): number {
  const unit = deltaMode === 1 ? wheelPixelsPerLine : deltaMode === 2 ? wheelPixelsPerPage : 1;
  const pixels = Math.max(-maxWheelDeltaPx, Math.min(maxWheelDeltaPx, deltaY * unit));
  return Math.exp(-pixels * (pinch ? pinchZoomPerPixel : wheelZoomPerPixel));
}

/** The "+" / "−" buttons: 25 points up or down, kept inside 1%–500%. */
export function stepZoomPercent(currentPercent: number, direction: 1 | -1): number {
  const next = Math.round(currentPercent) + direction * zoomButtonStepPercent;
  return Math.min(Math.max(next, minZoomPercent), maxZoomPercent);
}

/**
 * "Centraliza a folha na melhor escala": the largest zoom that shows the whole sheet (0,0 to
 * width × height cm) with a margin, centred in the visible area. `insetPx` is the band the rulers
 * cover at the top and left of the viewport.
 */
export function fitSheetView(sheet: { width: number; height: number }, viewport: ViewportSize, insetPx = 0): CadView {
  const availableWidth = Math.max(viewport.width - insetPx, 1);
  const availableHeight = Math.max(viewport.height - insetPx, 1);
  const margin = Math.min(fitSheetMarginPx, availableWidth / 8, availableHeight / 8);
  const fitted = Math.min((availableWidth - margin * 2) / sheet.width, (availableHeight - margin * 2) / sheet.height);
  const scale = clampScale(fitted);
  return {
    scale,
    x: insetPx + (availableWidth - sheet.width * scale) / 2,
    y: insetPx + (availableHeight - sheet.height * scale) / 2,
  };
}

/** The view that puts the middle of `box` in the middle of the visible area at `percent` zoom. */
export function viewCenteredAtPercent(box: Bounds, percent: number, viewport: ViewportSize, insetPx = 0): CadView {
  const scale = clampScale(scaleOfPercent(percent));
  const centerX = insetPx + (viewport.width - insetPx) / 2;
  const centerY = insetPx + (viewport.height - insetPx) / 2;
  return { scale, x: centerX - ((box.minX + box.maxX) / 2) * scale, y: centerY - ((box.minY + box.maxY) / 2) * scale };
}
