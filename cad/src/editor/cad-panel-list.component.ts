import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { type PatternPanel, cutLabel } from './pattern-model';
import { removePanel, updatePanel } from './pattern-operations';
import { CadSidebarSectionComponent } from './cad-sidebar-section.component';
import { CadSidebarIconComponent } from './cad-sidebar-icon.component';
import { CadPanelThumbnailComponent } from './cad-panel-thumbnail.component';
import { EditorStateService } from './editor-state.service';
import { CadCommandsService } from './cad-commands.service';
import { centerViewOnPanel } from './cad-panel-focus';
import { defineGrades, hasSeparatedGrades } from './cad-define-grades';

type PanelFlag = 'hidden' | 'gradingHidden' | 'locked';

/**
 * "Painéis": every panel of the molde as a card (grid) or a row (list), with eye / grade / lock /
 * delete icons. Clicking a panel selects it and centres the table on it.
 */
@Component({
  selector: 'mc-cad-panel-list',
  imports: [NgTemplateOutlet, CadSidebarSectionComponent, CadSidebarIconComponent, CadPanelThumbnailComponent],
  template: `
    @let display = state.display;
    @if (hasSeparated()) {
      <button type="button" class="define-grades" (click)="defineGrades(state)">Definir grades</button>
    }
    <mc-cad-sidebar-section title="Painéis" [flush]="true">
      <ng-container sectionActions>
        <button type="button" class="sb-head-button" title="Mostrar cor dos tecidos" aria-label="Mostrar cor dos tecidos"
          [attr.aria-pressed]="display.showFabricColor()" (click)="display.showFabricColor.set(!display.showFabricColor())">
          <mc-cad-sidebar-icon name="fabric" />
        </button>
        <button type="button" class="sb-head-button" title="Mostrar área da margem de costura" aria-label="Mostrar área da margem de costura"
          [attr.aria-pressed]="display.showAllowanceArea()" (click)="display.showAllowanceArea.set(!display.showAllowanceArea())">
          <mc-cad-sidebar-icon name="allowance-area" />
        </button>
        <button type="button" class="sb-head-button" title="Esconder Grades" aria-label="Esconder Grades"
          [attr.aria-pressed]="display.hideGrades()" (click)="display.hideGrades.set(!display.hideGrades())">
          <mc-cad-sidebar-icon name="grades" />
        </button>
        <button type="button" class="sb-head-button" [title]="listMode() ? 'Mudar para visualização em grade' : 'Mudar para visualização em lista'"
          [attr.aria-label]="listMode() ? 'Mudar para visualização em grade' : 'Mudar para visualização em lista'"
          (click)="display.panelListMode.set(listMode() ? 'grid' : 'list')">
          <mc-cad-sidebar-icon [name]="listMode() ? 'grid' : 'list'" />
        </button>
      </ng-container>

      @if (!state.doc().panels.length) {
        <p class="panels-empty">Nenhum painel ainda. Desenhe um com as ferramentas de Construção.</p>
      } @else if (listMode()) {
        <ul class="panel-rows">
          @for (panel of state.doc().panels; track panel.id) {
            <li class="panel-row" [class.panel-selected]="panel.id === selectedId()" [class.panel-faded]="panel.hidden">
              <button type="button" class="panel-row-name" [title]="panel.name" [attr.aria-current]="panel.id === selectedId()" (click)="focus(panel)">{{ panel.name }}</button>
              <ng-container *ngTemplateOutlet="icons; context: { $implicit: panel }" />
            </li>
          }
        </ul>
      } @else {
        <ul class="panel-cards">
          @for (panel of state.doc().panels; track panel.id) {
            <li class="panel-card" [class.panel-selected]="panel.id === selectedId()" [class.panel-faded]="panel.hidden">
              <ng-container *ngTemplateOutlet="icons; context: { $implicit: panel }" />
              <button type="button" class="panel-card-open" [title]="panel.name" [attr.aria-current]="panel.id === selectedId()" (click)="focus(panel)">
                <mc-cad-panel-thumbnail [panel]="panel" [selected]="panel.id === selectedId()" />
                <span class="panel-card-name">{{ panel.name }} {{ cutText(panel) }}</span>
              </button>
            </li>
          }
        </ul>
      }
    </mc-cad-sidebar-section>

    <ng-template #icons let-panel>
      <span class="panel-icons">
        <button type="button" class="sb-small-button" [title]="panel.hidden ? 'Mostrar' : 'Esconder'" [attr.aria-label]="(panel.hidden ? 'Mostrar ' : 'Esconder ') + panel.name"
          [attr.aria-pressed]="panel.hidden" (click)="toggle(panel, 'hidden')">
          <mc-cad-sidebar-icon [name]="panel.hidden ? 'eye-off' : 'eye'" [size]="13" />
        </button>
        <button type="button" class="sb-small-button" [title]="panel.gradingHidden ? 'Mostrar Grade' : 'Esconder Grade'"
          [attr.aria-label]="(panel.gradingHidden ? 'Mostrar grade de ' : 'Esconder grade de ') + panel.name" [attr.aria-pressed]="panel.gradingHidden" (click)="toggle(panel, 'gradingHidden')">
          <mc-cad-sidebar-icon [name]="panel.gradingHidden ? 'grades-off' : 'grades'" [size]="13" />
        </button>
        <button type="button" class="sb-small-button" [title]="panel.locked ? 'Destravar' : 'Travar'" [attr.aria-label]="(panel.locked ? 'Destravar ' : 'Travar ') + panel.name"
          [attr.aria-pressed]="panel.locked" (click)="toggle(panel, 'locked')">
          <mc-cad-sidebar-icon [name]="panel.locked ? 'lock' : 'unlock'" [size]="13" />
        </button>
        <button type="button" class="sb-small-button sb-small-danger" title="Deletar Painel" [attr.aria-label]="'Deletar painel ' + panel.name" (click)="remove(panel)">
          <mc-cad-sidebar-icon name="trash" [size]="13" />
        </button>
      </span>
    </ng-template>
  `,
  styles: `
    :host { display: flex; flex-direction: column; flex: 1 0 auto; min-width: 0; }
    mc-cad-sidebar-section { flex: 1 0 auto; margin-bottom: 0; }
    .sb-head-button, .sb-small-button {
      display: inline-flex; align-items: center; justify-content: center; padding: 0; border: 0; border-radius: 5px;
      background: transparent; color: var(--mc-text-secondary); cursor: pointer;
    }
    .sb-head-button { width: 23px; height: 23px; }
    .sb-small-button { width: 20px; height: 20px; }
    .sb-head-button:hover, .sb-small-button:hover, .sb-head-button[aria-pressed='true'] { background: var(--mc-accent-surface); color: var(--mc-brand); }
    .sb-small-button[aria-pressed='true'] { color: var(--mc-brand); }
    .sb-small-danger:hover { background: #FDECEC; color: #EB5757; }
    .sb-head-button:focus-visible, .sb-small-button:focus-visible, .panel-card-open:focus-visible, .panel-row-name:focus-visible { outline: 2px solid var(--mc-brand); outline-offset: -2px; }
    .define-grades {
      flex: 0 0 auto; height: 26px; margin-bottom: 3px; padding: 0 8px; border: 0; border-radius: 6px;
      background: var(--mc-brand); color: #fff; font: 500 12px var(--mc-font-body); cursor: pointer;
    }
    .define-grades:hover { background: var(--mc-brand-hover-soft); }
    .define-grades:focus-visible { outline: 2px solid var(--mc-brand); outline-offset: 1px; }
    .panels-empty { margin: 0; padding: 10px 7px; color: var(--mc-text-secondary); font: 12px/1.45 var(--mc-font-body); }
    ul { margin: 0; padding: 0; list-style: none; }
    .panel-cards { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 3px; }
    .panel-card {
      display: flex; flex-direction: column; align-items: center; min-width: 0; padding: 8px 4px 6px;
      border: 1px solid var(--mc-surface-alt); border-radius: 2px; background: var(--mc-surface);
    }
    .panel-card:hover { background: var(--mc-surface-hover); }
    .panel-selected, .panel-selected:hover { background: var(--mc-surface-tint-selected); border-color: var(--mc-brand); }
    .panel-faded mc-cad-panel-thumbnail, .panel-faded .panel-card-name, .panel-faded .panel-row-name { opacity: 0.45; }
    .panel-icons { display: inline-flex; align-items: center; gap: 3px; flex: 0 0 auto; }
    .panel-card-open {
      display: flex; flex-direction: column; align-items: center; gap: 6px; width: 100%; min-width: 0; margin-top: 4px; padding: 0;
      border: 0; background: transparent; color: var(--mc-text); cursor: pointer;
    }
    .panel-card-name, .panel-row-name { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
    .panel-card-name { max-width: 70%; font: 10px var(--mc-font-body); text-transform: uppercase; }
    .panel-rows { display: flex; flex-direction: column; gap: 3px; }
    .panel-row { display: flex; align-items: center; gap: 4px; min-width: 0; height: 32px; padding: 0 6px; border: 1px solid var(--mc-surface-alt); border-radius: 2px; }
    .panel-row-name {
      flex: 1 1 auto; min-width: 0; height: 100%; padding: 0; border: 0; background: transparent;
      color: var(--mc-text); font: 12px var(--mc-font-body); text-align: left; cursor: pointer;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadPanelListComponent {
  /** The card reads "NOME cortar 1x" and cuts it with an ellipsis, as the original does ("FRENTE c..."). */
  protected cutText(panel: PatternPanel): string {
    return cutLabel(panel);
  }
  protected readonly state = inject(EditorStateService);
  private readonly commands = inject(CadCommandsService);
  /** "Definir grades" shows while separated size panels exist (after Separar todos os Tam.). */
  protected readonly hasSeparated = computed(() => hasSeparatedGrades(this.state.doc()));
  protected readonly defineGrades = defineGrades;
  protected readonly listMode = computed(() => this.state.display.panelListMode() === 'list');
  protected readonly selectedId = computed(() => this.state.selectedPanel()?.id ?? null);

  protected focus(panel: PatternPanel): void {
    this.state.selection.set({ kind: 'panel', panelId: panel.id });
    centerViewOnPanel(this.state, this.commands, panel);
  }

  protected toggle(panel: PatternPanel, flag: PanelFlag): void {
    this.state.commit(updatePanel(this.state.doc(), panel.id, (p) => ({ ...p, [flag]: !p[flag] })));
  }

  protected remove(panel: PatternPanel): void {
    if (this.selectedId() === panel.id) this.state.selection.set({ kind: 'none' });
    this.state.commit(removePanel(this.state.doc(), panel.id));
  }
}
