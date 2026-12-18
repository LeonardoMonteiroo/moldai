import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CadNumberFieldComponent } from './cad-number-field.component';
import { CadSidebarSwitchComponent } from './cad-sidebar-switch.component';
import { cadSidebarStyles } from './cad-sidebar-styles';
import { EditorStateService } from './editor-state.service';

/** Options of Pence: the opening and depth of the dart, and whether it opens (cuts) the panel. */
@Component({
  selector: 'mc-cad-tool-options-dart',
  imports: [CadNumberFieldComponent, CadSidebarSwitchComponent],
  template: `
    @let settings = state.settings;
    <mc-cad-number-field label="Abertura" [value]="settings.dartWidthCm()" [min]="0.5" [max]="15" [step]="0.5" [stepper]="true"
      (valueChange)="settings.dartWidthCm.set($event)" />
    <mc-cad-number-field label="Profundidade" [value]="settings.dartDepthCm()" [min]="1" [max]="40" [step]="0.5" [stepper]="true"
      (valueChange)="settings.dartDepthCm.set($event)" />
    <mc-cad-sidebar-switch label="Abrir painel" [checked]="settings.dartOpensPanel()" (checkedChange)="settings.dartOpensPanel.set($event)" />
  `,
  styles: [cadSidebarStyles, `:host { display: block; min-width: 0; }`],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadToolOptionsDartComponent {
  protected readonly state = inject(EditorStateService);
}
