import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { type PatternPanel } from './pattern-model';
import { applyPropertiesToAllPanels, canRemoveAllNotches, panelRotationChoices, textSizeChoices } from './cad-panel-properties-model';
import { rotatePanel, updatePanel } from './pattern-operations';
import { closestGrainOption, grainOptions, reverseGrain } from './grain-direction';
import { CadSidebarSectionComponent } from './cad-sidebar-section.component';
import { CadSidebarIconComponent } from './cad-sidebar-icon.component';
import { CadSidebarSwitchComponent } from './cad-sidebar-switch.component';
import { CadNumberFieldComponent } from './cad-number-field.component';
import { cadSidebarStyles } from './cad-sidebar-styles';
import { formatDecimal } from './cad-sidebar-format';
import { centerViewOnPanel } from './cad-panel-focus';
import { EditorStateService } from './editor-state.service';
import { CadCommandsService } from './cad-commands.service';

type PanelSwitch = 'allowMirror' | 'tubularFold' | 'showReference' | 'showQuantity';

const switches: { key: PanelSwitch; label: string }[] = [
  { key: 'allowMirror', label: 'Permitir Espelhar' },
  { key: 'tubularFold', label: 'Dobra no Tecido Tubular' },
  { key: 'showReference', label: 'Exibir Referência' },
  { key: 'showQuantity', label: 'Exibir Quantidade' },
];

/** "Propriedades" of the selected panel: name, text size, grain, rotation, quantity and the cutting switches. */
@Component({
  selector: 'mc-cad-panel-properties',
  imports: [CadSidebarSectionComponent, CadSidebarIconComponent, CadSidebarSwitchComponent, CadNumberFieldComponent],
  template: `
    @let p = panel();
    <mc-cad-sidebar-section title="Propriedades">
      <div class="sb-row">
        <span class="sb-label">Nome</span>
        <button type="button" class="sb-icon-button" title="Centralizar painel na tela" aria-label="Centralizar painel na tela" (click)="locate()">
          <mc-cad-sidebar-icon name="locate" />
        </button>
        <button type="button" class="sb-icon-button" title="Girar 90°" aria-label="Girar 90°" [disabled]="p.locked" (click)="rotate()">
          <mc-cad-sidebar-icon name="rotate" />
        </button>
        <input class="sb-text-input name-input" aria-label="Nome do painel" maxlength="60" [value]="p.name" [title]="p.name"
          (change)="rename($any($event.target))" (keydown.enter)="$any($event.target).blur()" />
      </div>

      <div class="sb-row">
        <label class="sb-label" for="panel-text-size">Tam. do texto</label>
        <select id="panel-text-size" class="sb-select" (change)="change({ textSize: +$any($event.target).value })">
          @for (size of textSizes(); track size) {
            <option [value]="size" [selected]="size === p.textSize">{{ cm(size) }}</option>
          }
        </select>
      </div>

      <div class="sb-row">
        <label class="sb-label" for="panel-grain">Sentido do fio</label>
        <button type="button" class="sb-icon-button" title="Centralizar painel na tela" aria-label="Centralizar painel na tela" (click)="locate()">
          <mc-cad-sidebar-icon name="locate" />
        </button>
        <button type="button" class="sb-icon-button" title="Inverter sentido do fio" aria-label="Inverter sentido do fio" (click)="change({ grainAngle: reverse(p.grainAngle) })">
          <mc-cad-sidebar-icon name="swap" />
        </button>
        <select id="panel-grain" class="sb-select sb-select-narrow" (change)="change({ grainAngle: +$any($event.target).value })">
          @for (option of grains; track option.angle) {
            <option [value]="option.angle" [selected]="option.angle === grain()">{{ option.arrow }}</option>
          }
        </select>
      </div>

      <div class="sb-row">
        <label class="sb-label" for="panel-rotation">Rotação Permitida</label>
        <select id="panel-rotation" class="sb-select" (change)="change({ rotationAllowed: $any($event.target).value })">
          @for (choice of rotations; track choice.value) {
            <option [value]="choice.value" [selected]="choice.value === p.rotationAllowed">{{ choice.label }}</option>
          }
        </select>
      </div>

      <mc-cad-number-field class="quantity" label="Quantidade" unit="" [decimals]="0" [step]="1" [min]="1" [max]="9" [stepper]="true"
        [value]="p.cutQuantity" (valueChange)="change({ cutQuantity: $event })" />

      @for (item of switches; track item.key) {
        <mc-cad-sidebar-switch [label]="item.label" [checked]="p[item.key]" (checkedChange)="setSwitch(item.key, $event)" />
      }

      <button type="button" class="sb-primary first-action" (click)="applyToAll()">Aplicar em todos os painéis</button>
      <button type="button" class="sb-primary" [disabled]="!canRemoveNotches(p)" (click)="change({ notches: [] })">Remover todos os piques</button>
    </mc-cad-sidebar-section>
  `,
  styles: [
    cadSidebarStyles,
    `
      :host { display: block; min-width: 0; }
      .name-input { flex: 0 1 84px; text-align: right; }
      .quantity { margin: 4px 0; }
      .first-action { margin-top: 10px; }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadPanelPropertiesComponent {
  readonly panel = input.required<PatternPanel>();
  private readonly state = inject(EditorStateService);
  private readonly commands = inject(CadCommandsService);
  protected readonly grains = grainOptions;
  protected readonly rotations = panelRotationChoices;
  protected readonly switches = switches;
  protected readonly reverse = reverseGrain;
  protected readonly canRemoveNotches = canRemoveAllNotches;
  protected readonly grain = computed(() => closestGrainOption(this.panel().grainAngle).angle);
  protected readonly textSizes = computed(() => textSizeChoices(this.panel().textSize));

  /** "1,4 cm", "0,25 cm", "3 cm". */
  protected cm(value: number): string {
    return `${formatDecimal(value, 2).replace(/0+$/, '').replace(/,$/, '')} cm`;
  }

  protected setSwitch(key: PanelSwitch, on: boolean): void {
    const values: Partial<PatternPanel> = {};
    values[key] = on;
    this.change(values);
  }

  protected change(values: Partial<PatternPanel>): void {
    this.state.commit(updatePanel(this.state.doc(), this.panel().id, (p) => ({ ...p, ...values })));
  }

  protected rename(field: HTMLInputElement): void {
    const name = field.value.trim();
    if (name && name !== this.panel().name) this.change({ name });
    else field.value = this.panel().name;
  }

  protected rotate(): void {
    this.state.commit(updatePanel(this.state.doc(), this.panel().id, (p) => rotatePanel(p, 90)));
  }

  protected locate(): void {
    centerViewOnPanel(this.state, this.commands, this.panel());
  }

  /** Copies this panel's cutting properties (not its name or shape) to every panel of the molde. */
  protected applyToAll(): void {
    this.state.commit(applyPropertiesToAllPanels(this.state.doc(), this.panel()));
  }
}
