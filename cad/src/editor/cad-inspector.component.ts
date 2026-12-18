import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { CadOverviewComponent } from './cad-overview.component';
import { CadSelectionPropertiesComponent } from './cad-selection-properties.component';
import { CadPanelTransformComponent } from './cad-panel-transform.component';
import { CadPanelPropertiesComponent } from './cad-panel-properties.component';
import { CadPanelListComponent } from './cad-panel-list.component';
import { CadSidebarPointComponent } from './cad-sidebar-point.component';
import { CadSidebarHelpComponent } from './cad-sidebar-help.component';
import { CadLinePropertiesComponent } from './cad-line-properties.component';
import { CadSeamLinksComponent } from './cad-seam-links.component';
import { CadToolOptionsComponent, toolsWithOptions } from './cad-tool-options.component';
import { EditorStateService } from './editor-state.service';

/**
 * Right sidebar of the editor, top to bottom: the active tool's options (or, with Selecionar, the
 * selected panel's size and Propriedades / the selected point / line / text), the Painéis list, and
 * "Precisa de Ajuda?" pinned at the bottom. On phones cad.css turns it into a bottom sheet.
 */
@Component({
  selector: 'mc-cad-inspector',
  imports: [
    CadOverviewComponent,
    CadSelectionPropertiesComponent,
    CadPanelTransformComponent,
    CadPanelPropertiesComponent,
    CadPanelListComponent,
    CadSidebarPointComponent,
    CadSidebarHelpComponent,
    CadToolOptionsComponent,
    CadLinePropertiesComponent,
    CadSeamLinksComponent,
  ],
  template: `
    @let tool = state.tool();
    @let selection = state.selection();
    @let panel = state.selectedPanel();
    <div class="inspector-scroll">
      @if (hasOptions()) {
        <mc-cad-tool-options />
      }
      @if (state.doc().seamLinks?.length) {
        <mc-cad-seam-links />
      }
      @if (tool === 'line' || tool === 'points' || selection.kind === 'line') {
        <mc-cad-line-properties />
      }
      @if (tool === 'select' && selection.kind === 'panel' && panel) {
        <mc-cad-panel-transform [panel]="panel" />
        <mc-cad-panel-properties [panel]="panel" />
      }
      @if (tool === 'select' && selection.kind === 'point' && panel) {
        <mc-cad-sidebar-point [panel]="panel" [index]="selection.index" />
      }
      @if ((tool === 'select' && selection.kind === 'edge') || ((tool === 'select' || tool === 'text') && selection.kind === 'text')) {
        <mc-cad-selection-properties />
      }
      <mc-cad-panel-list />
      @if (tool === 'select' && selection.kind === 'none') {
        <mc-cad-overview />
      }
    </div>
    <mc-cad-sidebar-help />
  `,
  styles: `
    :host(.cad-inspector) { box-sizing: border-box; padding: 3px; background: var(--mc-surface-alt); overflow: hidden; }
    .inspector-scroll {
      display: flex; flex-direction: column; flex: 1 1 auto; min-height: 0; min-width: 0;
      overflow-x: hidden; overflow-y: auto; overscroll-behavior: contain;
    }
  `,
  host: { class: 'cad-inspector' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadInspectorComponent {
  protected readonly state = inject(EditorStateService);
  protected readonly hasOptions = computed(() => toolsWithOptions.has(this.state.tool()));
}
