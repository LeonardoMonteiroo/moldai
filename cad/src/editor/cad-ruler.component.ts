import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { type RulerTick, rulerTicks } from './cad-ruler-ticks';

/** Thickness of the rulers in screen pixels (the canvas leaves this band free at the top and left). */
export const cadRulerSizePx = 20;

const tickLengthPx: Record<RulerTick['size'], number> = { major: 9, half: 6, minor: 3 };

/**
 * One cm ruler (top or left) of the cutting table. It sits over the canvas, so pixel 0 of the ruler
 * is pixel 0 of the canvas and the ticks line up with the drawing as it is panned and zoomed.
 */
@Component({
  selector: 'mc-cad-ruler',
  template: `
    <svg class="cad-ruler-svg" [attr.width]="horizontal() ? lengthPx() : size" [attr.height]="horizontal() ? size : lengthPx()" aria-hidden="true">
      <path class="cad-ruler-ticks" [attr.d]="tickPath()" />
      @for (tick of labels(); track tick.px) {
        @if (horizontal()) {
          <text class="cad-ruler-label" [attr.x]="tick.px + 2" y="9">{{ tick.label }}</text>
        } @else {
          <text class="cad-ruler-label" x="9" [attr.y]="tick.px - 2" [attr.transform]="'rotate(-90 9 ' + (tick.px - 2) + ')'">{{ tick.label }}</text>
        }
      }
      @if (cursorPx(); as c) {
        <path class="cad-ruler-cursor" [attr.d]="horizontal() ? 'M' + c + ' 0V' + size : 'M0 ' + c + 'H' + size" />
      }
    </svg>
  `,
  host: { class: 'cad-ruler', '[class.cad-ruler-top]': 'horizontal()', '[class.cad-ruler-left]': '!horizontal()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadRulerComponent {
  readonly orientation = input.required<'top' | 'left'>();
  /** Screen pixels per centimetre. */
  readonly scale = input.required<number>();
  /** Where 0 cm sits, in pixels from the canvas edge. */
  readonly offsetPx = input.required<number>();
  readonly lengthPx = input.required<number>();
  /** Pointer position in pixels along this ruler, or null when the pointer is off the table. */
  readonly cursorPx = input<number | null>(null);

  protected readonly size = cadRulerSizePx;
  protected readonly horizontal = computed(() => this.orientation() === 'top');
  private readonly ticks = computed(() => rulerTicks({ scale: this.scale(), offsetPx: this.offsetPx(), lengthPx: this.lengthPx() }));
  protected readonly labels = computed(() => this.ticks().filter((tick) => tick.label !== undefined && tick.px > cadRulerSizePx));
  /** All ticks in one path, drawn from the inner edge (next to the table) outwards. */
  protected readonly tickPath = computed(() => {
    const edge = cadRulerSizePx;
    const horizontal = this.horizontal();
    return this.ticks()
      .map((tick) => {
        const at = Math.round(tick.px) + 0.5;
        const from = edge - tickLengthPx[tick.size];
        return horizontal ? `M${at} ${from}V${edge}` : `M${from} ${at}H${edge}`;
      })
      .join('');
  });
}
