import { Injectable, inject, signal } from '@angular/core';
import { type Vec } from './pattern-geometry';
import { mergeBounds } from './pattern-geometry';
import { type PatternPanel, panelTableBounds } from './pattern-model';
import {
  addPanel,
  duplicatePanel,
  flipPanel,
  movePanel,
  removePanel,
  updatePanel,
} from './pattern-operations';
import { type BodyMeasurements, basicBodiceFront, defaultMeasurements, straightSkirtFront } from './pattern-templates';
import { EditorStateService } from './editor-state.service';
import { duplicateSelectedLine, flipSelectedLine } from './cad-line-commands';
import { cadRulerSizePx } from './cad-ruler.component';
import { panelFocusZoomPercent, stepZoomPercent, viewCenteredAtPercent } from './cad-view-math';
import { type CadToolId } from './cad-tools';
import { patternFileName, patternToSvg } from './pattern-export';
import { patternToDxf } from './pattern-dxf';
import { arrangePanelsOnSheet, mirrorDirectionFor, neighbourPanelId, pastedPanels, smoothPanelCurves, toggleTransformMode } from './cad-topbar-operations';
import { toggleLockOfSelection } from './cad-panel-lock';
import { removeSelectedObject } from './cad-remove';

/** Pop-ups opened from the top bar and the user menu (rendered by the top bar). */
export type CadTopbarDialog = 'pattern-properties' | 'shortcuts' | 'help' | 'print';

/** Actions shared by the top bar, the properties panel and the keyboard shortcuts. */
@Injectable()
export class CadCommandsService {
  private readonly state = inject(EditorStateService);
  /** Size of the visible table, kept current by the canvas (needed to zoom around its centre). */
  readonly viewport = signal({ width: 0, height: 0 });
  readonly measurements = signal<BodyMeasurements>(defaultMeasurements);
  /** The pop-up open over the editor, or null. */
  readonly openDialog = signal<CadTopbarDialog | null>(null);

  chooseTool(tool: CadToolId): void {
    this.state.tool.set(tool);
  }

  /** "+" button and ⌘+: 25 points up (limits in cad-view-math.ts). */
  zoomIn(): void {
    this.setZoom(stepZoomPercent(this.state.zoomPercent(), 1));
  }

  zoomOut(): void {
    this.setZoom(stepZoomPercent(this.state.zoomPercent(), -1));
  }

  /** Sets the zoom around the centre of the table (the scale is clamped to 1%–500% by the state). */
  setZoom(percent: number): void {
    this.state.setZoomPercent(percent, this.viewport());
  }

  /** ⌘0 and the "Ajustar à tela" item: the whole sheet (print area) on screen. */
  fit(): void {
    this.state.fitSheet(this.viewport(), this.rulerInsetPx());
  }

  /** Frames the panels instead of the sheet (used after Reorganizar Painéis and adding a base). */
  fitContent(): void {
    this.state.fitToContent(this.viewport());
  }

  /** Rotacionar / Redimensionar: on/off buttons; one on turns the other off. */
  toggleTransformMode(mode: 'rotate' | 'resize'): void {
    const display = this.state.display;
    const next = toggleTransformMode({ rotate: display.rotateMode(), resize: display.resizeMode() }, mode);
    display.rotateMode.set(next.rotate);
    display.resizeMode.set(next.resize);
  }

  /** Inverter na Vertical (⌘K) swaps left and right; Inverter na Horizontal (⌘L) swaps top and bottom. */
  flip(direction: 'horizontal' | 'vertical'): void {
    const mirror = mirrorDirectionFor(direction);
    if (flipSelectedLine(this.state, mirror)) return;
    this.changeSelectedPanel((panel) => flipPanel(panel, mirror));
  }

  duplicate(): void {
    if (duplicateSelectedLine(this.state)) return;
    const panel = this.state.selectedPanel();
    if (!panel) return;
    const copy = duplicatePanel(panel);
    this.state.commit(addPanel(this.state.doc(), copy));
    this.state.selection.set({ kind: 'panel', panelId: copy.id });
  }

  /** Suavizar Curvas: every curve of the selected panel becomes a symmetric arc. */
  smoothCurves(): void {
    this.changeSelectedPanel(smoothPanelCurves);
  }

  /** Reorganizar Painéis: packs every panel into rows the width of the print sheet, then frames them. */
  arrangePanels(): void {
    this.state.commit(arrangePanelsOnSheet(this.state.doc(), this.state.printSheet().width));
    this.fitContent();
  }

  /**
   * Travar / Destravar: locks the selected panel, or unlocks it when it is already locked. The panel
   * stays selected, so the button then reads the other word (see cad-panel-lock.ts).
   */
  toggleLock(): void {
    const result = toggleLockOfSelection(this.state.doc(), this.state.selection(), this.state.selectedPanel());
    if (!result) return;
    this.state.commit(result.doc);
    this.state.selection.set(result.selection);
  }

  /** Fotografar Painéis na Tela (G): keeps a faded copy of the panels to compare; again clears it. */
  toggleGhost(): void {
    const ghost = this.state.display.ghostPanels;
    ghost.set(ghost() ? null : this.state.doc().panels.map((panel) => ({ ...panel })));
  }

  /** ⌘C. The selection holds one panel at a time, so the clipboard gets that one. */
  copy(): boolean {
    const panel = this.state.selectedPanel();
    if (panel) this.state.clipboard.set([panel]);
    return !!panel;
  }

  /** ⌘X: copies the selected panel and removes it. */
  cut(): void {
    const panel = this.state.selectedPanel();
    if (!panel || panel.locked || !this.copy()) return;
    this.state.commit(removePanel(this.state.doc(), panel.id));
    this.state.selection.set({ kind: 'none' });
  }

  /** ⌘V: adds copies 5 cm away; pasting again cascades from the last copies. */
  paste(): void {
    const copies = pastedPanels(this.state.clipboard());
    if (!copies.length) return;
    this.state.commit(copies.reduce(addPanel, this.state.doc()));
    this.state.clipboard.set(copies);
    this.state.selection.set({ kind: 'panel', panelId: copies[copies.length - 1].id });
  }

  /** ⌘A. Only one panel can be selected at a time, so it selects the first one. */
  selectAll(): void {
    const first = this.state.doc().panels[0];
    if (first) this.state.selection.set({ kind: 'panel', panelId: first.id });
  }

  /** ⌘→ / ⌘←: selects the next or previous visible panel and centres the table on it at 150%. */
  selectNeighbourPanel(step: 1 | -1): void {
    const id = neighbourPanelId(this.state.doc().panels, this.state.selectedPanel()?.id ?? null, step);
    const panel = this.state.doc().panels.find((p) => p.id === id);
    if (!panel) return;
    this.state.selection.set({ kind: 'panel', panelId: panel.id });
    this.focusOn(panel);
  }

  /** Backspace/Delete and the Remover button: removes the selected line, point, text or panel at once. Locked panels stay. */
  remove(): void {
    const result = removeSelectedObject(this.state.doc(), this.state.selection());
    if (!result) return;
    this.state.commit(result.doc);
    this.state.selection.set(result.selection);
  }

  /** Arrow keys: nudges the selected panel 1 mm (1 cm with Shift). */
  nudge(dx: number, dy: number): void {
    this.changeSelectedPanel((panel) => movePanel(panel, { x: dx, y: dy }));
  }

  addBase(kind: 'skirt' | 'bodice'): void {
    const position = this.freeSpot();
    const panel = kind === 'skirt' ? straightSkirtFront(this.measurements(), position) : basicBodiceFront(this.measurements(), position);
    this.state.commit(addPanel(this.state.doc(), panel));
    this.state.selection.set({ kind: 'panel', panelId: panel.id });
    this.state.tool.set('select');
    setTimeout(() => this.fitContent());
  }

  /** ⌘P and the printer button: opens "Imprimir Molde", which downloads a real-size PDF (cad-print-dialog.component.ts). */
  print(): void {
    this.state.saveNow();
    this.openDialog.set('print');
  }

  downloadSvg(): void {
    this.downloadDrawing(patternToSvg(this.state.doc(), this.state.patternName()), 'svg', 'image/svg+xml');
  }

  downloadDxf(): void {
    this.downloadDrawing(patternToDxf(this.state.doc()), 'dxf', 'application/dxf');
  }

  private downloadDrawing(content: string, extension: 'svg' | 'dxf', mimeType: string): void {
    const title = this.state.patternName();
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = patternFileName(title).replace(/\.svg$/, `.${extension}`);
    link.click();
    window.moldaiCad.exported();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /** Changes the selected panel, unless it is locked ("Travar"). */
  private changeSelectedPanel(change: Parameters<typeof updatePanel>[2]): void {
    const panel = this.state.selectedPanel();
    if (panel && !panel.locked) this.state.commit(updatePanel(this.state.doc(), panel.id, change));
  }

  private focusOn(panel: PatternPanel): void {
    this.state.view.set(viewCenteredAtPercent(panelTableBounds(panel), panelFocusZoomPercent, this.viewport(), this.rulerInsetPx()));
  }

  /** The rulers cover a band at the top and left of the table; fitting and centring leave it free. */
  private rulerInsetPx(): number {
    return this.state.display.rulers() ? cadRulerSizePx : 0;
  }

  /** To the right of everything already on the table, so a new base never covers another panel. */
  private freeSpot(): Vec {
    const all = mergeBounds(this.state.doc().panels.map(panelTableBounds));
    return all ? { x: Math.ceil(all.maxX + 5), y: Math.max(0, Math.floor(all.minY)) + 2 } : { x: 2, y: 2 };
  }
}
