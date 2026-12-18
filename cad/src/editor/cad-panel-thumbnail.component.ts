import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { type Vec, bounds } from './pattern-geometry';
import { type PatternPanel, cuttingOutline, sewingOutline, toTable } from './pattern-model';
import { panelLineStyles } from './cad-line-styles';

const thumbnailWidth = 92;
const thumbnailHeight = 52;
const thumbnailPadding = 3;

function outlinePath(points: readonly Vec[], toThumb: (p: Vec) => Vec): string {
  if (!points.length) return '';
  return `M${points.map((p) => { const t = toThumb(p); return `${t.x.toFixed(1)} ${t.y.toFixed(1)}`; }).join('L')}Z`;
}

/**
 * The small drawing of a panel on its Painéis card, scaled to fit: the continuous base line (the panel outline)
 * and, when there is a seam allowance, the dashed cutting line around it (same convention as the canvas).
 */
@Component({
  selector: 'mc-cad-panel-thumbnail',
  template: `
    @let shape = paths();
    <svg [attr.viewBox]="'0 0 ' + width + ' ' + height" [attr.width]="width" [attr.height]="height" aria-hidden="true">
      <path class="thumb-base" [class.thumb-selected]="selected()" [attr.d]="shape.base" />
      @if (shape.allowance; as allowance) {
        <path class="thumb-allowance" [class.thumb-dotted]="shape.allowanceDotted" [attr.d]="allowance" />
      }
    </svg>
  `,
  styles: `
    :host { display: block; line-height: 0; }
    svg { display: block; max-width: 100%; height: auto; }
    path { fill: none; stroke-width: 1; stroke-linejoin: round; vector-effect: non-scaling-stroke; }
    .thumb-base { stroke: var(--mc-thumb-stroke); fill: #fff; }
    .thumb-base.thumb-selected { fill: var(--mc-thumb-selected-fill); stroke: var(--mc-thumb-selected-stroke); }
    .thumb-allowance { stroke: var(--mc-thumb-allowance); stroke-dasharray: 2 2; }
    .thumb-allowance.thumb-dotted { stroke-dasharray: 1 2; stroke-linecap: round; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadPanelThumbnailComponent {
  readonly panel = input.required<PatternPanel>();
  readonly selected = input(false);
  protected readonly width = thumbnailWidth;
  protected readonly height = thumbnailHeight;

  protected readonly paths = computed(() => {
    const panel = this.panel();
    const cut = toTable(panel, cuttingOutline(panel));
    const sewing = toTable(panel, sewingOutline(panel).points);
    const box = bounds(cut);
    const boxWidth = Math.max(box.maxX - box.minX, 0.01);
    const boxHeight = Math.max(box.maxY - box.minY, 0.01);
    const k = Math.min((thumbnailWidth - thumbnailPadding * 2) / boxWidth, (thumbnailHeight - thumbnailPadding * 2) / boxHeight);
    const offsetX = (thumbnailWidth - boxWidth * k) / 2;
    const offsetY = (thumbnailHeight - boxHeight * k) / 2;
    const toThumb = (p: Vec): Vec => ({ x: offsetX + (p.x - box.minX) * k, y: offsetY + (p.y - box.minY) * k });
    const styles = panelLineStyles(panel);
    return {
      base: outlinePath(sewing, toThumb),
      allowance: styles.allowance ? outlinePath(cut, toThumb) : null,
      allowanceDotted: styles.allowance === 'dotted',
    };
  });
}
