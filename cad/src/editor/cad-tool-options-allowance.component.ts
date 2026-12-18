import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { type AllowanceFinish } from './pattern-allowance-outline';
import { applyAllowanceToWholePanel, removeSewingAllowance, setSewingDotted } from './pattern-allowance';
import { type PatternPanel, hasAllowance } from './pattern-model';
import { updatePanel } from './pattern-operations';
import { CadNumberFieldComponent } from './cad-number-field.component';
import { cadSidebarStyles } from './cad-sidebar-styles';
import { EditorStateService } from './editor-state.service';

const finishChoices: { value: AllowanceFinish; label: string }[] = [
  { value: 'straight', label: 'Reto' },
  { value: 'chamfer', label: 'Chanfrado' },
  { value: 'none', label: 'Sem acabamento' },
  { value: 'round', label: 'Redondo' },
];

/** Options of Margem de Costura: Inicial, Final, Acabamento and, with a panel selected, the whole-panel actions. */
@Component({
  selector: 'mc-cad-tool-options-allowance',
  imports: [CadNumberFieldComponent],
  template: `
    @let settings = state.settings;
    <mc-cad-number-field label="Inicial" [value]="settings.allowanceCm()" [min]="0" [max]="5" [step]="0.1" [stepper]="true"
      (valueChange)="settings.allowanceCm.set($event)" />
    <mc-cad-number-field label="Final" [value]="settings.allowanceEndCm() ?? settings.allowanceCm()" [min]="0" [max]="5" [step]="0.1" [stepper]="true"
      (valueChange)="settings.allowanceEndCm.set($event)" />
    <div class="sb-row">
      <label class="sb-label" for="allowance-finish">Acabamento</label>
      <select id="allowance-finish" class="sb-select wide" (change)="settings.allowanceFinish.set($any($event.target).value)">
        @for (choice of finishes; track choice.value) {
          <option [value]="choice.value" [selected]="choice.value === settings.allowanceFinish()">{{ choice.label }}</option>
        }
      </select>
    </div>
    @if (state.selectedPanel(); as panel) {
      <button type="button" class="sb-primary first" [disabled]="panel.locked" (click)="applyToWholePanel()">Aplicar costura em todo o painel</button>
      @if (hasSeam(panel)) {
        <button type="button" class="sb-primary" [disabled]="panel.locked" (click)="change(setDotted)">Aplicar pontilhado ao painel</button>
        <button type="button" class="sb-soft" [disabled]="panel.locked" (click)="change(removeSeam)">Remover somente a costura</button>
      }
    }
  `,
  styles: [
    cadSidebarStyles,
    `
      :host { display: block; min-width: 0; }
      .first { margin-top: 14px; }
      .wide { width: 128px; }
      .sb-soft {
        display: block; width: 100%; height: 26px; margin-top: 6px; padding: 0 8px; border: 0; border-radius: 6px;
        background: var(--mc-accent-surface); color: var(--mc-brand); font: 500 12px var(--mc-font-body); cursor: pointer;
      }
      .sb-soft:hover:not(:disabled) { background: var(--mc-accent-hover); }
      .sb-soft:disabled { background: var(--mc-surface-alt); color: var(--mc-text-disabled); cursor: default; }
      .sb-soft:focus-visible { outline: 2px solid var(--mc-brand); outline-offset: 1px; }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadToolOptionsAllowanceComponent {
  protected readonly state = inject(EditorStateService);
  protected readonly finishes = finishChoices;
  protected readonly hasSeam = hasAllowance;
  protected readonly removeSeam = removeSewingAllowance;
  protected readonly setDotted = (panel: PatternPanel) => setSewingDotted(panel, true);

  protected applyToWholePanel(): void {
    const { settings } = this.state;
    this.change((panel) => applyAllowanceToWholePanel(panel, settings.allowanceCm(), settings.allowanceFinish()));
  }

  protected change(change: (panel: PatternPanel) => PatternPanel): void {
    const panel = this.state.selectedPanel();
    if (panel && !panel.locked) this.state.commit(updatePanel(this.state.doc(), panel.id, change));
  }
}
