import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, viewChild } from '@angular/core';
import type { Vec } from './pattern-geometry';
import type { ConstructionLine } from './pattern-model';
import { linePath } from './pattern-line-path';
import { cadLineDraftFor } from './cad-line-draft';
import { cadTextEditFor } from './cad-text-edit';
import { EditorStateService } from './editor-state.service';

const inkColor = 'var(--mc-text)';
const brandColor = 'var(--mc-brand)';
/** Text boxes are laid out at 20 px per cm and scaled down, so the browser never sees a tiny font. */
const textBoxScale = 20;
const markerSizePx = 7;

/**
 * Loose construction lines (Retângulo, Elipse, Linha, Curva, Mão Livre, Marcar Pontos) with their
 * point markers, the preview of the line being drawn, and the text box of the Texto tool. Used as
 * `<g mcCadCanvasLines />` inside the canvas's zoomed group. Picking is done by the pointer
 * controller with geometry (cad-pointer-line-select.ts), so nothing here takes pointer events except
 * the text box. Uses `svg:` element prefixes because the host is an SVG <g>.
 */
@Component({
  selector: 'g[mcCadCanvasLines]',
  template: `
    @for (line of lines(); track line.id) {
      <svg:g class="cad-line" [attr.data-line]="line.id" pointer-events="none">
        <svg:path fill="none" vector-effect="non-scaling-stroke" [attr.d]="path(line)" [attr.stroke]="line.id === selectedId() ? brand : ink"
          [attr.stroke-width]="line.id === selectedId() ? 2 : 1" />
        @if (!hidePoints() || line.id === selectedId()) {
          @for (p of line.points; track $index) {
            <svg:rect vector-effect="non-scaling-stroke" [attr.x]="p.x - marker() / 2" [attr.y]="p.y - marker() / 2" [attr.width]="marker()" [attr.height]="marker()"
              [attr.fill]="line.id === selectedId() ? brand : '#fff'" [attr.stroke]="line.id === selectedId() ? brand : ink" stroke-width="1" />
          }
        }
      </svg:g>
    }
    @if (draftPath(); as d) {
      <svg:path class="cad-line-draft" fill="none" vector-effect="non-scaling-stroke" stroke-dasharray="5 3" pointer-events="none" [attr.d]="d"
        [attr.stroke]="brand" stroke-width="1.5" />
    }
    @for (p of draftMarkers(); track $index) {
      <svg:rect pointer-events="none" [attr.x]="p.x - marker() / 2" [attr.y]="p.y - marker() / 2" [attr.width]="marker()" [attr.height]="marker()" [attr.fill]="brand" />
    }
    @if (editing(); as box) {
      <svg:g [attr.transform]="'translate(' + box.x + ' ' + box.y + ') scale(' + 1 / boxScale + ')'">
        <svg:foreignObject x="0" [attr.y]="-box.fontPx * 0.95" [attr.width]="box.widthPx" [attr.height]="box.fontPx * 1.4">
          <input #textBox type="text" autocomplete="off" aria-label="Texto" [value]="box.text"
            [style.font-size.px]="box.fontPx" [style.width.px]="box.widthPx" [style.height.px]="box.fontPx * 1.4"
            style="box-sizing: border-box; padding: 0 4px; border: 1px solid var(--mc-brand); background: var(--mc-surface); color: var(--mc-text); font-family: var(--mc-font-body); outline: none;"
            (input)="onInput($event)" (keydown.tab)="finishFrom($event)" (keydown.enter)="finishFrom($event)" (keydown.escape)="finishFrom($event)"
            (blur)="textEdit.finish()" (pointerdown)="$event.stopPropagation()" />
        </svg:foreignObject>
      </svg:g>
    }
  `,
  host: { class: 'cad-lines' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadCanvasLinesComponent {
  private readonly state = inject(EditorStateService);
  private readonly draft = cadLineDraftFor(this.state);
  protected readonly textEdit = cadTextEditFor(this.state);
  private readonly textBox = viewChild<ElementRef<HTMLInputElement>>('textBox');

  protected readonly ink = inkColor;
  protected readonly brand = brandColor;
  protected readonly boxScale = textBoxScale;
  protected readonly lines = computed(() => this.state.doc().lines);
  protected readonly selectedId = computed(() => this.state.selectedLine()?.id ?? null);
  protected readonly hidePoints = this.state.display.hidePoints;
  /** Marker side in cm: it keeps its size on screen. */
  protected readonly marker = computed(() => markerSizePx / this.state.view().scale);

  /** The preview of the line being drawn: the fixed points plus the segment up to the pointer. */
  protected readonly draftPath = computed(() => {
    const mode = this.draft.mode();
    const points = this.draft.points();
    if (!points.length || (mode !== 'line' && mode !== 'points' && mode !== 'curve')) return '';
    const next = mode === 'curve' ? this.draft.snappedCursor() : this.draft.segmentEnd();
    return linePath({ points: next ? [...points, next] : points, closed: false, smooth: mode === 'curve' });
  });
  protected readonly draftMarkers = computed<Vec[]>(() => {
    const mode = this.draft.mode();
    return mode === 'line' || mode === 'points' || mode === 'curve' ? this.draft.points() : [];
  });

  protected readonly editing = computed(() => {
    const id = this.textEdit.textId();
    const text = id ? this.state.doc().texts.find((t) => t.id === id) : undefined;
    if (!text) return null;
    const fontPx = text.size * textBoxScale;
    return { x: text.position.x, y: text.position.y, text: text.text, fontPx, widthPx: Math.max(6, text.text.length + 2) * fontPx * 0.62 };
  });

  constructor() {
    effect(() => {
      const box = this.textBox();
      // A moment later, so the press that opened the box does not take the focus back.
      if (box) setTimeout(() => (box.nativeElement.focus(), box.nativeElement.select()), 50);
    });
  }

  protected path(line: ConstructionLine): string {
    return linePath(line);
  }

  protected onInput(event: Event): void {
    this.textEdit.setContent((event.target as HTMLInputElement).value);
  }

  protected finishFrom(event: Event): void {
    event.preventDefault();
    this.textEdit.finish();
  }
}
