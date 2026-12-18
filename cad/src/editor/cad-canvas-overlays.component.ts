import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { Bounds, Vec } from './pattern-geometry';
import { transformHandleSizePx } from './cad-render-handles';
import { type EdgeMeasureMark, type SheetRect, measureFontPx } from './cad-render-overlays';

/** How far the guide lines run past the panel, in cm: 200 m, well past any cutting table. */
const guideReachCm = 20000;

/**
 * Layers of the table that are not panels, drawn inside the canvas's zoomed group:
 * - `under` (behind the panels): print sheets and alignment guides;
 * - `over` (above them): edge lengths and transform handles of the selected panel.
 * Uses `svg:` element prefixes because the host is an SVG <g>.
 */
@Component({
  selector: 'g[mcCadCanvasOverlays]',
  template: `
    @if (layer() === 'under') {
      @for (sheet of printSheets(); track $index) {
        <svg:rect class="cad-print-sheet-rect" [attr.x]="sheet.x" [attr.y]="sheet.y" [attr.width]="sheet.width" [attr.height]="sheet.height" />
      }
      @if (guides(); as b) {
        <svg:path class="cad-guide" [attr.d]="guidePath(b)" />
      }
    } @else {
      @for (m of measures(); track $index) {
        <svg:text class="cad-edge-measure" [attr.x]="m.at.x + m.normal.x * (m.outsetCm + m.pushPx / scale())" [attr.y]="m.at.y + m.normal.y * (m.outsetCm + m.pushPx / scale())"
          [attr.font-size]="measureFontPx / scale()" [attr.dy]="4 / scale()">{{ m.text }}</svg:text>
      }
      @for (h of handles(); track $index) {
        <svg:rect class="cad-transform-handle" [attr.x]="h.x - handleSize() / 2" [attr.y]="h.y - handleSize() / 2"
          [attr.width]="handleSize()" [attr.height]="handleSize()" />
      }
    }
  `,
  host: { class: 'cad-overlays' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadCanvasOverlaysComponent {
  protected readonly measureFontPx = measureFontPx;
  readonly layer = input.required<'under' | 'over'>();
  /** Screen pixels per cm, so text and offsets keep their size on screen. */
  readonly scale = input.required<number>();
  readonly printSheets = input<SheetRect[]>([]);
  /** Box of the selected panel to extend across the table, or null. */
  readonly guides = input<Bounds | null>(null);
  readonly measures = input<EdgeMeasureMark[]>([]);
  /** Corner handles of the selected panel (Rotacionar / Redimensionar), table coordinates. */
  readonly handles = input<Vec[]>([]);

  protected handleSize(): number {
    return transformHandleSizePx / this.scale();
  }

  protected guidePath(b: Bounds): string {
    const far = guideReachCm;
    return `M${-far} ${b.minY}H${far}M${-far} ${b.maxY}H${far}M${b.minX} ${-far}V${far}M${b.maxX} ${-far}V${far}`;
  }
}
