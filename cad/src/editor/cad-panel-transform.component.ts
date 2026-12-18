import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { type PatternPanel } from './pattern-model';
import { updatePanel } from './pattern-operations';
import { type TransformField, applyTransformField, panelBox, rotateAroundCentre } from './panel-transform';
import { applyMultiTransformField, selectionBox } from './cad-multi-box';
import { cadMultiSelectionFor } from './cad-multi-selection';
import { CadSidebarIconComponent } from './cad-sidebar-icon.component';
import { formatDecimal, parseDecimal } from './cad-sidebar-format';
import { EditorStateService } from './editor-state.service';

/**
 * L (largura) and A (altura) of the selected panel with the proportion lock between them, X and Y of
 * its top-left corner, and the "cm | %" switch: in % the sizes read 100 and typing 110 grows the panel
 * by 10% of the size it has at that moment. With Rotacionar on, an angle field (↻) turns the panel around its
 * centre: typing 90 and Enter turns it 90° and the field goes back to 0.
 * With two or more panels picked together (Shift + clique) the box describes the whole set instead: see cad-multi-box.ts.
 */
@Component({
  selector: 'mc-cad-panel-transform',
  imports: [CadSidebarIconComponent],
  template: `
    <div class="transform-grid">
      <span class="transform-label" aria-hidden="true">L</span>
      <input class="transform-input" inputmode="decimal" aria-label="Largura" [value]="shown('width')" [disabled]="blocked()"
        (change)="apply('width', $event)" (keydown.enter)="$any($event.target).blur()" />
      <button type="button" class="transform-lock" [title]="keep() ? 'Manter proporção (ligado)' : 'Manter proporção (desligado)'" aria-label="Manter proporção"
        [attr.aria-pressed]="keep()" (click)="state.display.keepProportion.set(!keep())">
        <mc-cad-sidebar-icon [name]="keep() ? 'lock' : 'unlock'" [size]="12" />
      </button>
      <span class="transform-label" aria-hidden="true">X</span>
      <input class="transform-input" inputmode="decimal" aria-label="Posição X" [value]="shown('x')" [disabled]="blocked()"
        (change)="apply('x', $event)" (keydown.enter)="$any($event.target).blur()" />
      <span class="transform-label" aria-hidden="true">A</span>
      <input class="transform-input" inputmode="decimal" aria-label="Altura" [value]="shown('height')" [disabled]="blocked()"
        (change)="apply('height', $event)" (keydown.enter)="$any($event.target).blur()" />
      <span class="transform-label" aria-hidden="true">Y</span>
      <input class="transform-input" inputmode="decimal" aria-label="Posição Y" [value]="shown('y')" [disabled]="blocked()"
        (change)="apply('y', $event)" (keydown.enter)="$any($event.target).blur()" />
      @if (state.display.rotateMode() && !group().length) {
        <span class="transform-angle-icon" title="Ângulo de rotação (graus)"><mc-cad-sidebar-icon name="rotate" [size]="13" /></span>
        <input class="transform-input transform-angle" inputmode="decimal" aria-label="Ângulo de rotação" value="0" [disabled]="blocked()"
          (change)="rotate($event)" (keydown.enter)="$any($event.target).blur()" />
      }
    </div>
    <div class="transform-units" role="group" aria-label="Unidade de largura e altura">
      <button type="button" [attr.aria-pressed]="!percent()" (click)="state.display.transformUnit.set('cm')">cm</button>
      <button type="button" [attr.aria-pressed]="percent()" (click)="state.display.transformUnit.set('%')">%</button>
    </div>
    @if (blocked()) {
      <p class="transform-locked">{{ group().length ? 'Há painel travado na seleção. Destrave na lista de Painéis para mudar o tamanho ou a posição.' : 'Painel travado. Destrave na lista de Painéis para mudar o tamanho ou a posição.' }}</p>
    }
  `,
  styles: `
    :host { display: block; min-width: 0; margin-bottom: 3px; padding: 10px 10px 12px; background: var(--mc-surface); }
    .transform-grid {
      display: grid; grid-template-columns: 14px minmax(0, 1fr) 16px 14px minmax(0, 1fr);
      grid-auto-rows: 30px; align-items: center; column-gap: 6px;
    }
    .transform-label { color: var(--mc-text); font: 600 12px var(--mc-font-body); }
    .transform-input {
      min-width: 0; height: 24px; padding: 0 2px; border: 0; border-bottom: 1px solid var(--mc-border); background: transparent;
      color: var(--mc-text); font: 12px var(--mc-font-body); text-align: right;
    }
    .transform-input:focus { border-bottom-color: var(--mc-brand); outline: none; }
    .transform-input:disabled { color: var(--mc-text-disabled); }
    .transform-angle-icon { grid-column: 4; grid-row: 3; display: inline-flex; color: var(--mc-text-secondary); }
    .transform-angle { grid-column: 5; grid-row: 3; }
    .transform-lock {
      grid-column: 3; grid-row: 1 / span 2; display: inline-flex; align-items: center; justify-content: center;
      width: 16px; height: 34px; padding: 0; border: 0; border-radius: 4px; background: transparent; color: var(--mc-text-secondary); cursor: pointer;
    }
    .transform-lock[aria-pressed='true'] { color: var(--mc-brand); }
    .transform-lock:hover { background: var(--mc-accent-surface); }
    .transform-units { display: flex; width: 80px; margin: 10px auto 0; padding: 2px; border-radius: 6px; background: var(--mc-surface-alt); }
    .transform-units button {
      flex: 1 1 0; height: 20px; padding: 0; border: 0; border-radius: 5px; background: transparent;
      color: var(--mc-text-secondary); font: 12px var(--mc-font-body); cursor: pointer;
    }
    .transform-units button[aria-pressed='true'] { background: var(--mc-surface); color: var(--mc-text); font-weight: 600; box-shadow: 0 1px 2px rgb(var(--mc-ink-rgb) / 0.12); }
    .transform-lock:focus-visible, .transform-units button:focus-visible { outline: 2px solid var(--mc-brand); }
    .transform-locked { margin: 8px 0 0; color: var(--mc-text-secondary); font: 11px/1.45 var(--mc-font-body); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadPanelTransformComponent {
  readonly panel = input.required<PatternPanel>();
  protected readonly state = inject(EditorStateService);
  protected readonly keep = this.state.display.keepProportion;
  protected readonly percent = computed(() => this.state.display.transformUnit() === '%');
  /** The panels picked together (2 or more), or empty: then the box is the single panel's. */
  protected readonly group = computed(() => {
    const ids = cadMultiSelectionFor(this.state).panelIds();
    return ids.length > 1 ? this.state.doc().panels.filter((panel) => ids.includes(panel.id)) : [];
  });
  protected readonly blocked = computed(() => (this.group().length ? this.group().some((panel) => panel.locked) : this.panel().locked));
  private readonly box = computed(() => (this.group().length ? selectionBox(this.group())! : panelBox(this.panel())));

  protected shown(field: TransformField): string {
    if (this.percent() && (field === 'width' || field === 'height')) return '100';
    return formatDecimal(this.box()[field], 2);
  }

  protected apply(field: TransformField, event: Event): void {
    const input = event.target as HTMLInputElement;
    const value = parseDecimal(input.value);
    const mode = { percent: this.percent(), keepProportion: this.keep() };
    if (this.group().length) {
      if (value !== null) this.state.commit(applyMultiTransformField(this.state.doc(), this.group().map((p) => p.id), field, value, mode));
    } else {
      const current = this.panel();
      const next = value === null ? current : applyTransformField(current, field, value, mode);
      if (next !== current) this.state.commit(updatePanel(this.state.doc(), current.id, () => next));
    }
    // In % the field reads 100 again after scaling, so the text is reset by hand.
    input.value = this.shown(field);
  }

  /** Relative turn: the typed angle is applied once and the field goes back to 0. */
  protected rotate(event: Event): void {
    const input = event.target as HTMLInputElement;
    const degrees = parseDecimal(input.value);
    const current = this.panel();
    if (degrees !== null) {
      const next = rotateAroundCentre(current, degrees);
      if (next !== current) this.state.commit(updatePanel(this.state.doc(), current.id, () => next));
    }
    input.value = '0';
  }
}
