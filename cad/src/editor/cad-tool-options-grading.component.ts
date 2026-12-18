import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { type CadToolId } from './cad-tools';
import { CadGradeActionsComponent } from './cad-grade-actions.component';
import { CadGradeTableComponent } from './cad-grade-table.component';
import { CadGradeToastComponent } from './cad-grade-toast.component';
import { needsGradeSetupMessage } from './cad-grade-notice';
import { CadNumberFieldComponent } from './cad-number-field.component';
import { cadSidebarStyles } from './cad-sidebar-styles';
import { EditorStateService } from './editor-state.service';

/** Options of the Gradação tools: the size table, Gradação Automática values, the Copiar Gradação axes and Agrupar Gradação. */
@Component({
  selector: 'mc-cad-tool-options-grading',
  imports: [CadNumberFieldComponent, CadGradeActionsComponent, CadGradeTableComponent, CadGradeToastComponent],
  template: `
    @let settings = state.settings;
    <mc-cad-grade-toast />
    @switch (tool()) {
      @case ('autoGrade') {
        <mc-cad-number-field label="Horizontal" glyph="arrows-horizontal" [value]="settings.autoGradeHorizontalCm()" [min]="0" [max]="999" [step]="0.25"
          [stepper]="true" (valueChange)="settings.autoGradeHorizontalCm.set($event)" />
        <mc-cad-number-field label="Vertical" glyph="arrows-vertical" [value]="settings.autoGradeVerticalCm()" [min]="0" [max]="999" [step]="0.25"
          [stepper]="true" (valueChange)="settings.autoGradeVerticalCm.set($event)" />
        @if (state.doc().sizes.length === 0) {
          <p class="sb-error" role="status">{{ needsSetup }}</p>
        } @else {
          <p class="sb-hint">Dê um duplo clique no centro do painel para gerar um contorno por tamanho, crescendo nas duas direções.</p>
        }
        <mc-cad-grade-actions />
      }
      @case ('copyGrade') {
        <p class="copy-title">Valores a copiar</p>
        <div class="copy-axes">
          <label class="copy-axis"><input type="checkbox" [checked]="settings.copyGradeX()" (change)="settings.copyGradeX.set($any($event.target).checked)" /> X</label>
          <label class="copy-axis"><input type="checkbox" [checked]="settings.copyGradeY()" (change)="settings.copyGradeY.set($any($event.target).checked)" /> Y</label>
        </div>
      }
      @case ('groupGrade') {
        <p class="sb-hint">Selecione os painéis separados com Shift + clique e dê um duplo clique em um deles. Os nomes precisam terminar com o tamanho, como NOME-P.</p>
      }
      @default {
        <mc-cad-grade-table />
      }
    }
  `,
  styles: [
    cadSidebarStyles,
    `
      :host { display: block; min-width: 0; }
      .copy-title { margin: 0 0 6px; color: var(--mc-text); font: 12px var(--mc-font-body); }
      .copy-axes { display: flex; gap: 18px; }
      .copy-axis { display: inline-flex; align-items: center; gap: 6px; color: var(--mc-text); font: 12px var(--mc-font-body); cursor: pointer; }
      .copy-axis input { width: 14px; height: 14px; margin: 0; accent-color: var(--mc-brand); }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadToolOptionsGradingComponent {
  readonly tool = input.required<CadToolId>();
  protected readonly state = inject(EditorStateService);
  protected readonly needsSetup = needsGradeSetupMessage;
}
