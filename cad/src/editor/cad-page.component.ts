import { ChangeDetectionStrategy, Component, OnDestroy, computed, effect, inject, input, signal, viewChild } from '@angular/core';
import { CadTopbarComponent } from './cad-topbar.component';
import { CadToolboxComponent } from './cad-toolbox.component';
import { CadCanvasComponent } from './cad-canvas.component';
import { CadCanvasSidebarSplitterComponent, sidebarDefaultWidthPx } from './cad-canvas-sidebar-splitter.component';
import { CadInspectorComponent } from './cad-inspector.component';
import { CadIconComponent } from './cad-icon.component';
import { CadMeasureCheckPanelComponent } from './cad-measure-check-panel.component';
import { CadMeasureTableComponent } from './cad-measure-table.component';
import { EditorStateService } from './editor-state.service';
import { CadCommandsService } from './cad-commands.service';
import { normalizeDocument } from './pattern-model';
import { updateDraft } from './moldai-import';
import { cadShortcutFor } from './cad-shortcuts';

/**
 * The molde editor ("CAD"). The original opens it on its own subdomain (cad.<site>/<id>); this static
 * build opens it at /cad?id=<id>, full screen, without the site's header and side menu.
 */
@Component({
  selector: 'mc-cad-page',
  imports: [ CadTopbarComponent, CadToolboxComponent, CadCanvasComponent, CadCanvasSidebarSplitterComponent, CadInspectorComponent, CadIconComponent, CadMeasureCheckPanelComponent, CadMeasureTableComponent],
  providers: [EditorStateService, CadCommandsService],
  template: `
      <mc-cad-topbar />
      <!-- Layout: toolbox | table (with rulers) | splitter | sidebar. Phones stack them (see cad.css). -->
      <div class="cad-body" [class.cad-inspector-open]="inspectorOpen()" [style.--cad-inspector]="sidebarWidth() + 'px'">
        <mc-cad-toolbox />
        <div class="cad-table">
          <mc-cad-canvas (showProperties)="inspectorOpen.set(true)" />
          <mc-cad-measure-check-panel />
          <mc-cad-measure-table />
          <button type="button" class="cad-inspector-toggle" [attr.aria-expanded]="inspectorOpen()" (click)="inspectorOpen.set(!inspectorOpen())">
            <mc-cad-icon [name]="inspectorOpen() ? 'x' : 'sliders'" [size]="16" />
            <span>{{ inspectorOpen() ? 'Fechar' : 'Propriedades' }}</span>
          </button>
        </div>
        <mc-cad-canvas-sidebar-splitter [width]="sidebarWidth()" (widthChange)="sidebarWidth.set($event)" />
        <mc-cad-inspector />
      </div>
  `,
  host: { class: 'cad-page', '[class.cad-dark]': 'state.display.darkMode()', '(document:keydown)': 'onKeyDown($event)', '(window:beforeunload)': 'state.saveNow()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadPageComponent implements OnDestroy {
  protected readonly state = inject(EditorStateService);
  protected readonly commands = inject(CadCommandsService);
  private readonly canvas = viewChild(CadCanvasComponent);

  protected readonly inspectorOpen = signal(false);
  /** Right sidebar width in px, set by dragging the splitter (not saved, like the original). */
  protected readonly sidebarWidth = signal(sidebarDefaultWidthPx);
  constructor() {
    effect(() => {
      const id=this.state.selectedPanel()?.id;
      window.moldaiCad.selected(id?.replace(/^moldai:/,'') ?? null);
    });
    window.currentDrawing=()=>this.state.doc();
    window.receiveDrawing=doc=>this.state.receiveDrawing(normalizeDocument(doc));
    window.applyDraft=seed=>{
      const draft=updateDraft(this.state.doc(),seed);
      this.state.selection.set({kind:'none'});
      this.state.setTool('select');
      this.state.commit(draft);
      requestAnimationFrame(()=>this.commands.fitContent());
    };
    window.addEventListener('moldai-save',()=>this.state.saveNow());
    effect(() => {
      const canvas = this.canvas();
      if (canvas) {
        const viewport = canvas.viewport();
        this.commands.viewport.set(viewport);
        if (viewport.width > 0 && viewport.height > 0 && !this.fitted) {
          this.fitted = true;
          requestAnimationFrame(() => {
            this.commands.fitContent();
            if (window.moldaiCad.initialPrint) this.commands.print();
          });
        }
      }
    });
  }

  private fitted = false;
  ngOnDestroy(): void {
    this.state.saveNow();
  }

  protected onKeyDown(event: KeyboardEvent): void {
    const target = event.target as HTMLElement | null;
    if (target && (/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable)) return;
    // A pop-up of the top bar is open: keys belong to it (Backspace must not delete the panel behind).
    if (this.commands.openDialog() !== null || target?.closest('[role="dialog"], [role="menu"]')) return;
    const pointer = this.canvas()?.pointer;
    const action = cadShortcutFor(event);
    if (!action) return;
    event.preventDefault();
    switch (action.kind) {
      case 'tool':
        pointer?.cancelDraft();
        this.state.tool.set(action.tool);
        break;
      case 'undo':
        this.state.undo();
        break;
      case 'redo':
        this.state.redo();
        break;
      case 'zoom-in':
        this.commands.zoomIn();
        break;
      case 'zoom-out':
        this.commands.zoomOut();
        break;
      case 'fit':
        this.commands.fit();
        break;
      case 'flip':
        this.commands.flip(action.direction);
        break;
      case 'duplicate':
        this.commands.duplicate();
        break;
      case 'print':
        this.commands.print();
        break;
      case 'save':
        this.state.saveNow();
        break;
      case 'remove':
        if (pointer?.draft().length) pointer.removeLastDraftPoint();
        else this.commands.remove();
        break;
      case 'nudge':
        this.commands.nudge(action.dx, action.dy);
        break;
      case 'finish':
        pointer?.finishLine();
        break;
      case 'cancel':
        // A gesture in progress (preview, join picks, align picks) is dropped before anything else.
        if (pointer?.draft().length || pointer?.measure() || pointer?.preview() || this.state.settings.alignPicks().length) pointer?.cancelDraft();
        else if (this.state.selection().kind !== 'none') this.state.selection.set({ kind: 'none' });
        else this.state.tool.set('select');
        break;
      case 'toggle-snap':
        this.state.snap.update((on) => !on);
        break;
      case 'toggle-grid':
        this.state.grid.update((on) => !on);
        break;
    }
  }
}
