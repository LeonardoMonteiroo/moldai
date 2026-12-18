import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { CadSidebarIconComponent } from './cad-sidebar-icon.component';
import { clampNumber, formatDecimal, parseDecimal } from './cad-sidebar-format';

/**
 * A number row of the right sidebar: label on the left, an underlined box with its unit on the
 * right, and optional − / + buttons. Emits only valid numbers (within min/max), when the person
 * leaves the box, presses Enter or clicks − / +.
 */
@Component({
  selector: 'mc-cad-number-field',
  imports: [CadSidebarIconComponent],
  template: `
    <div class="number-row" [class.number-row-disabled]="disabled()" [class.number-row-stacked]="stacked()">
      @if (label()) {
        <span class="number-label">
          @if (glyph()) {
            <mc-cad-sidebar-icon [name]="glyph()" [size]="14" />
          }
          {{ label() }}
        </span>
      }
      <span class="number-controls">
        @if (stepper()) {
          <button type="button" class="number-step" [disabled]="disabled() || atMin()" [attr.aria-label]="'Diminuir ' + name()" (click)="nudge(-1)">
            <mc-cad-sidebar-icon name="minus" [size]="14" />
          </button>
        }
        <span class="number-box">
          <input type="text" inputmode="decimal" autocomplete="off" [value]="shown()" [disabled]="disabled()" [attr.aria-label]="name()"
            (change)="commit($event)" (keydown.enter)="$any($event.target).blur()" />
          @if (unit()) {
            <span class="number-unit">{{ unit() }}</span>
          }
        </span>
        @if (stepper()) {
          <button type="button" class="number-step" [disabled]="disabled() || atMax()" [attr.aria-label]="'Aumentar ' + name()" (click)="nudge(1)">
            <mc-cad-sidebar-icon name="plus" [size]="14" />
          </button>
        }
      </span>
    </div>
  `,
  styles: `
    :host { display: block; min-width: 0; }
    :host + :host { margin-top: 4px; }
    .number-row { display: flex; align-items: center; gap: 6px; min-height: 30px; }
    .number-label { display: inline-flex; align-items: center; gap: 8px; flex: 1 1 auto; min-width: 0; color: var(--mc-text); font: 12px/1.4 var(--mc-font-body); }
    .number-controls { display: inline-flex; align-items: center; gap: 6px; flex: 0 1 auto; min-width: 0; }
    .number-box { display: inline-flex; align-items: baseline; gap: 3px; width: 50px; min-width: 0; border-bottom: 1px solid var(--mc-border); }
    .number-box:focus-within { border-bottom-color: var(--mc-brand); }
    .number-box input {
      flex: 1 1 auto; width: 100%; min-width: 0; height: 24px; padding: 0; border: 0; background: transparent;
      color: var(--mc-text); font: 12px var(--mc-font-body); text-align: right; outline: none;
    }
    .number-unit { flex: 0 0 auto; color: var(--mc-text-disabled); font: 12px var(--mc-font-body); }
    .number-step {
      display: inline-flex; align-items: center; justify-content: center; flex: 0 0 auto; width: 26px; height: 26px;
      padding: 0; border: 0; border-radius: 6px; background: var(--mc-surface-soft); color: var(--mc-text); cursor: pointer;
    }
    .number-step:hover:not(:disabled) { background: var(--mc-accent-surface); color: var(--mc-brand); }
    .number-step:disabled { color: var(--mc-text-disabled); cursor: default; }
    .number-step:focus-visible { outline: 2px solid var(--mc-brand); }
    .number-row-stacked { flex-wrap: wrap; row-gap: 2px; }
    .number-row-stacked .number-label { flex-basis: 100%; }
    .number-row-stacked .number-controls { margin-left: auto; }
    .number-row-disabled .number-label, .number-row-disabled input { color: var(--mc-text-disabled); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadNumberFieldComponent {
  readonly label = input('');
  /** Accessible name when there is no visible label. */
  readonly ariaLabel = input('');
  /** Icon before the label (name from cad-sidebar-icon). */
  readonly glyph = input('');
  readonly value = input.required<number>();
  readonly unit = input('cm');
  readonly step = input(0.1);
  readonly min = input<number | null>(null);
  readonly max = input<number | null>(null);
  readonly decimals = input(2);
  readonly stepper = input(false);
  readonly disabled = input(false);
  /** Label on its own line, for long labels. */
  readonly stacked = input(false);
  readonly valueChange = output<number>();

  protected readonly name = computed(() => this.label() || this.ariaLabel());
  protected readonly shown = computed(() => formatDecimal(this.value(), this.decimals()));
  protected readonly atMin = computed(() => this.min() !== null && this.value() <= this.min()!);
  protected readonly atMax = computed(() => this.max() !== null && this.value() >= this.max()!);

  protected nudge(direction: 1 | -1): void {
    const next = clampNumber(this.value() + this.step() * direction, this.min(), this.max());
    // Avoid 0.30000000000000004 after a few clicks.
    this.valueChange.emit(Math.round(next * 1e6) / 1e6);
  }

  protected commit(event: Event): void {
    const field = event.target as HTMLInputElement;
    const parsed = parseDecimal(field.value);
    if (parsed !== null) {
      const next = clampNumber(parsed, this.min(), this.max());
      if (next !== this.value()) this.valueChange.emit(next);
    }
    // Shows the stored value again (also when the text was invalid or got clamped).
    field.value = formatDecimal(parsed === null ? this.value() : clampNumber(parsed, this.min(), this.max()), this.decimals());
  }
}
