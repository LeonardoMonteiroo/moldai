import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { grainOptions } from './grain-direction';
import { generatePanelFromSelection, canGeneratePanels } from './tool-generate-from-lines';
import { panelRotationChoices, panelTextSizes } from './cad-panel-properties-model';
import { CadSidebarSwitchComponent } from './cad-sidebar-switch.component';
import { cadSidebarStyles } from './cad-sidebar-styles';
import { formatDecimal } from './cad-sidebar-format';
import { EditorStateService } from './editor-state.service';

/** Options of Gerar Painel: the new panel's name, text size, grain and rotation, plus three switches and the button. */
@Component({
  selector: 'mc-cad-tool-options-generate',
  imports: [CadSidebarSwitchComponent],
  template: `
    @let settings = state.settings;
    <div class="sb-row">
      <label class="sb-label" for="generate-name">Nome</label>
      <input id="generate-name" class="sb-text-input name-input" maxlength="60" [value]="settings.generateName()"
        (change)="settings.generateName.set($any($event.target).value)" (keydown.enter)="$any($event.target).blur()" />
    </div>
    <div class="sb-row">
      <label class="sb-label" for="generate-text-size">Tam. do texto</label>
      <select id="generate-text-size" class="sb-select" (change)="settings.generateTextSize.set(+$any($event.target).value)">
        @for (size of textSizes; track size) {
          <option [value]="size" [selected]="size === settings.generateTextSize()">{{ cm(size) }}</option>
        }
      </select>
    </div>
    <div class="sb-row">
      <label class="sb-label" for="generate-grain">Sentido do fio</label>
      <select id="generate-grain" class="sb-select sb-select-narrow" (change)="settings.generateGrainAngle.set(+$any($event.target).value)">
        @for (option of grains; track option.angle) {
          <option [value]="option.angle" [selected]="option.angle === settings.generateGrainAngle()">{{ option.arrow }}</option>
        }
      </select>
    </div>
    <div class="sb-row">
      <label class="sb-label" for="generate-rotation">Rotação Permitida</label>
      <select id="generate-rotation" class="sb-select" (change)="settings.generateRotation.set($any($event.target).value)">
        @for (choice of rotations; track choice.value) {
          <option [value]="choice.value" [selected]="choice.value === settings.generateRotation()">{{ choice.label }}</option>
        }
      </select>
    </div>
    <mc-cad-sidebar-switch label="Painéis como referência" [checked]="settings.generateReference()" (checkedChange)="settings.generateReference.set($event)" />
    <mc-cad-sidebar-switch label="Selecionar forma" [checked]="settings.generateSelectShape()" (checkedChange)="settings.generateSelectShape.set($event)" />
    <mc-cad-sidebar-switch label="Excluir linhas de construção" [checked]="settings.generateDeleteLines()" (checkedChange)="settings.generateDeleteLines.set($event)" />
    <button type="button" class="sb-primary first" [disabled]="!canGenerate()" (click)="generate()">Gerar painel</button>
  `,
  styles: [
    cadSidebarStyles,
    `
      :host { display: block; min-width: 0; }
      .name-input { flex: 0 1 84px; text-align: right; }
      .first { margin-top: 10px; }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadToolOptionsGenerateComponent {
  protected readonly state = inject(EditorStateService);
  protected readonly textSizes = panelTextSizes;
  protected readonly grains = grainOptions;
  protected readonly rotations = panelRotationChoices;
  protected readonly canGenerate = computed(() => canGeneratePanels(this.state.doc(), this.state.selection()));

  /** "1,4 cm", "0,25 cm", "3 cm". */
  protected cm(value: number): string {
    return `${formatDecimal(value, 2).replace(/0+$/, '').replace(/,$/, '')} cm`;
  }

  /** The new panel becomes the selection; the tool stays Gerar Painel. */
  protected generate(): void {
    const { settings } = this.state;
    const result = generatePanelFromSelection(this.state.doc(), this.state.selection(), {
      name: settings.generateName(),
      textSize: settings.generateTextSize(),
      grainAngle: settings.generateGrainAngle(),
      rotationAllowed: settings.generateRotation(),
      asReference: settings.generateReference(),
      deleteLines: settings.generateDeleteLines(),
    });
    if (!result) return;
    this.state.commit(result.doc);
    this.state.selection.set({ kind: 'panel', panelId: result.panelId });
  }
}
