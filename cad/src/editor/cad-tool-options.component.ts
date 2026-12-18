import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { type CadToolId, toolById } from './cad-tools';
import { CadSidebarSectionComponent } from './cad-sidebar-section.component';
import { CadSidebarSwitchComponent } from './cad-sidebar-switch.component';
import { CadNumberFieldComponent } from './cad-number-field.component';
import { CadToolOptionsPerimeterComponent } from './cad-tool-options-perimeter.component';
import { CadToolOptionsNotchComponent } from './cad-tool-options-notch.component';
import { CadToolOptionsDartComponent } from './cad-tool-options-dart.component';
import { CadToolOptionsAlignComponent } from './cad-tool-options-align.component';
import { CadToolOptionsSizeTableComponent } from './cad-tool-options-size-table.component';
import { CadToolOptionsGradingComponent } from './cad-tool-options-grading.component';
import { CadToolOptionsMarkerComponent } from './cad-tool-options-marker.component';
import { CadToolOptionsAllowanceComponent } from './cad-tool-options-allowance.component';
import { CadToolOptionsGenerateComponent } from './cad-tool-options-generate.component';
import { CadToolOptionsJoinComponent } from './cad-tool-options-join.component';
import { cadSidebarStyles } from './cad-sidebar-styles';
import { EditorStateService } from './editor-state.service';

/** Tools that have an options panel in the sidebar. Drawing tools have none. */
export const toolsWithOptions: ReadonlySet<CadToolId> = new Set<CadToolId>([
  'perimeter',
  'generate',
  'allowance',
  'hem',
  'notch',
  'dart',
  'align',
  'parallel',
  'join',
  'sizeTable',
  'grade',
  'autoGrade',
  'copyGrade',
  'groupGrade',
  'safetyMargin',
  'cutPoint',
]);

/** The active tool's options, under a section titled with the tool's name. */
@Component({
  selector: 'mc-cad-tool-options',
  imports: [
    CadSidebarSectionComponent,
    CadSidebarSwitchComponent,
    CadNumberFieldComponent,
    CadToolOptionsPerimeterComponent,
    CadToolOptionsNotchComponent,
    CadToolOptionsDartComponent,
    CadToolOptionsAlignComponent,
    CadToolOptionsSizeTableComponent,
    CadToolOptionsGradingComponent,
    CadToolOptionsMarkerComponent,
    CadToolOptionsAllowanceComponent,
    CadToolOptionsGenerateComponent,
    CadToolOptionsJoinComponent,
  ],
  template: `
    @let settings = state.settings;
    <mc-cad-sidebar-section [title]="toolLabel()">
      @switch (tool()) {
        @case ('perimeter') {
          <mc-cad-tool-options-perimeter />
        }
        @case ('allowance') {
          <mc-cad-tool-options-allowance />
        }
        @case ('generate') {
          <mc-cad-tool-options-generate />
        }
        @case ('join') {
          <mc-cad-tool-options-join />
        }
        @case ('hem') {
          <mc-cad-number-field label="Largura" [value]="settings.hemCm()" [min]="0" [max]="5" [step]="0.1" [stepper]="true"
            (valueChange)="settings.hemCm.set($event)" />
          <mc-cad-number-field label="Dobras" unit="" [decimals]="0" [value]="settings.hemFolds()" [min]="1" [max]="5" [step]="1" [stepper]="true"
            (valueChange)="settings.hemFolds.set($event)" />
          <mc-cad-sidebar-switch label="Piques nas dobras" [checked]="settings.hemNotches()" (checkedChange)="settings.hemNotches.set($event)" />
        }
        @case ('notch') {
          <mc-cad-tool-options-notch />
        }
        @case ('dart') {
          <mc-cad-tool-options-dart />
        }
        @case ('parallel') {
          <mc-cad-number-field label="Distância" [value]="settings.parallelDistanceCm()" [min]="0.1" [max]="100" [step]="0.1" [stepper]="true"
            (valueChange)="settings.parallelDistanceCm.set($event)" />
        }
        @case ('align') {
          <mc-cad-tool-options-align />
        }
        @case ('sizeTable') {
          <mc-cad-tool-options-size-table />
        }
        @case ('safetyMargin') {
          <mc-cad-tool-options-marker [tool]="tool()" />
        }
        @case ('cutPoint') {
          <mc-cad-tool-options-marker [tool]="tool()" />
        }
        @default {
          <mc-cad-tool-options-grading [tool]="tool()" />
        }
      }
    </mc-cad-sidebar-section>
  `,
  styles: [cadSidebarStyles, `:host { display: block; min-width: 0; }`],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadToolOptionsComponent {
  protected readonly state = inject(EditorStateService);
  protected readonly tool = this.state.tool;
  protected readonly toolLabel = computed(() => toolById(this.tool()).label);
}
