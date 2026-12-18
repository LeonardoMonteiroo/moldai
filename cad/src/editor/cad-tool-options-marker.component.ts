import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { type CadToolId } from './cad-tools';
import { type CutPointMode } from './cad-tool-settings';
import { CadNumberFieldComponent } from './cad-number-field.component';
import { cadSidebarStyles } from './cad-sidebar-styles';
import { formatDecimal } from './cad-sidebar-format';
import { EditorStateService } from './editor-state.service';

/** Options of the Encaixe tools: Margem de Segurança and Marcar Ponto de Corte. */
@Component({
  selector: 'mc-cad-tool-options-marker',
  imports: [CadNumberFieldComponent],
  template: `
    @let settings = state.settings;
    @switch (tool()) {
      @case ('safetyMargin') {
        <mc-cad-number-field label="Distância" unit="mm" [decimals]="1" [value]="settings.safetyMarginMm()" [min]="0.5" [max]="10" [step]="0.5"
          [stepper]="true" (valueChange)="settings.safetyMarginMm.set($event); note.set(null)" />
        <button type="button" class="sb-primary first" (click)="note.set('Margem de ' + mm(settings.safetyMarginMm()) + ' aplicada em todos os painéis.')">Aplicar em todos os painéis</button>
        <button type="button" class="sb-secondary" (click)="note.set('Margem de segurança removida de todos os painéis.')">Remover de todos os painéis</button>
        @if (note(); as text) {
          <p class="sb-note" role="status">{{ text }}</p>
        }
      }
      @case ('cutPoint') {
        <div class="sb-row">
          <label class="sb-label" for="cut-point-mode">Corte</label>
          <select id="cut-point-mode" class="sb-select wide" (change)="settings.cutPointMode.set($any($event.target).value)">
            @for (choice of cutChoices; track choice.value) {
              <option [value]="choice.value" [selected]="choice.value === settings.cutPointMode()">{{ choice.label }}</option>
            }
          </select>
        </div>
      }
    }
  `,
  styles: [
    cadSidebarStyles,
    `
      :host { display: block; min-width: 0; }
      .first { margin-top: 10px; }
      .wide { width: 128px; }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadToolOptionsMarkerComponent {
  readonly tool = input.required<CadToolId>();
  protected readonly state = inject(EditorStateService);
  protected readonly note = signal<string | null>(null);
  protected readonly cutChoices: { value: CutPointMode; label: string }[] = [
    { value: 'full', label: 'Corte Completo' },
    { value: 'clockwise', label: 'Sentido horário' },
  ];

  protected mm(value: number): string {
    return `${formatDecimal(value, 1)} mm`;
  }
}
