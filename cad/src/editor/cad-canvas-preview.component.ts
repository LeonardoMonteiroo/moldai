import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import type { Vec } from './pattern-geometry';
import { toTable } from './pattern-model';
import { EditorStateService } from './editor-state.service';
import type { CadGesturePreview, CadPreviewLine, CadPreviewPointStyle } from './cad-gesture-preview';

const brand = 'var(--mc-brand)';
const blue = '#2F80ED';
const orange = '#F2994A';
const red = '#EB5757';

const lineLook: Record<CadPreviewLine['style'], { stroke: string; fill: string; dash: string; width: number }> = {
  shadow: { stroke: brand, fill: 'rgb(var(--mc-brand-rgb) / 0.18)', dash: '4 3', width: 1 },
  band: { stroke: brand, fill: 'none', dash: '5 3', width: 1.5 },
  guide: { stroke: blue, fill: 'none', dash: '', width: 1 },
  edge: { stroke: orange, fill: 'none', dash: '', width: 2.5 },
  result: { stroke: 'var(--mc-text)', fill: 'none', dash: '', width: 1.5 },
};

/**
 * Draws what a tool gesture previews (see cad-gesture-preview.ts) and, with a panel under the
 * pointer, that panel's control points in blue (the original highlights them on hover while a
 * modelling tool is active). Used as `<g mcCadCanvasPreview />` inside the zoomed group.
 */
@Component({
  selector: 'g[mcCadCanvasPreview]',
  template: `
    @for (p of hoverPoints(); track $index) {
      <svg:rect class="cad-hover-point" fill="#fff" [attr.stroke]="blue" stroke-width="1.5" vector-effect="non-scaling-stroke"
        [attr.x]="p.x - marker() / 2" [attr.y]="p.y - marker() / 2" [attr.width]="marker()" [attr.height]="marker()" pointer-events="none" />
    }
    @if (preview(); as preview) {
      @for (line of preview.lines; track $index) {
        <svg:path fill-rule="evenodd" vector-effect="non-scaling-stroke" pointer-events="none" [attr.d]="path(line)"
          [attr.fill]="look(line).fill" [attr.stroke]="look(line).stroke" [attr.stroke-width]="look(line).width"
          [attr.stroke-dasharray]="look(line).dash || null" />
      }
      @for (p of preview.points ?? []; track $index) {
        <svg:rect vector-effect="non-scaling-stroke" pointer-events="none" stroke-width="1.5"
          [attr.x]="p.at.x - marker() / 2" [attr.y]="p.at.y - marker() / 2" [attr.width]="marker()" [attr.height]="marker()"
          [attr.fill]="pointFill(p.style)" [attr.stroke]="pointStroke(p.style)" />
      }
      @for (label of preview.labels ?? []; track $index) {
        <svg:text class="cad-preview-label" pointer-events="none" font-family="Monaco, Menlo, monospace" fill="var(--mc-text)"
          [attr.x]="label.at.x" [attr.y]="label.at.y" [attr.font-size]="fontSize()" [attr.dy]="-fontSize() * 0.4">{{ label.text }}</svg:text>
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadCanvasPreviewComponent {
  private readonly state = inject(EditorStateService);
  readonly preview = input<CadGesturePreview | null>(null);
  /** The panel under the pointer, whose control points light up blue. */
  readonly hoverPanelId = input<string | null>(null);
  protected readonly blue = blue;

  protected readonly marker = computed(() => 8 / this.state.view().scale);
  protected readonly fontSize = computed(() => 12 / this.state.view().scale);
  protected readonly hoverPoints = computed<Vec[]>(() => {
    const id = this.hoverPanelId();
    const panel = id ? this.state.doc().panels.find((p) => p.id === id) : undefined;
    return panel && !panel.hidden && !panel.locked && this.state.tool() !== 'select' ? toTable(panel, panel.points) : [];
  });

  protected look(line: CadPreviewLine) {
    return lineLook[line.style];
  }

  protected path(line: CadPreviewLine): string {
    if (!line.points.length) return '';
    const body = line.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x} ${p.y}`).join(' ');
    return line.closed ? `${body} Z` : body;
  }

  protected pointFill(style: CadPreviewPointStyle): string {
    return style === 'start' ? red : style === 'ref' ? blue : '#fff';
  }

  protected pointStroke(style: CadPreviewPointStyle): string {
    return style === 'ref' ? blue : red;
  }
}
