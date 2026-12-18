import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { edgeLength } from './pattern-model';
import { updatePanel } from './pattern-operations';
import { updateLine } from './pattern-lines';
import { type PerimeterMode } from './cad-tool-settings';
import { redefineEdgeLength } from './cad-tool-options-perimeter';
import { drawnLineLength, isRedefinableLine, redefineLineLength } from './cad-tool-options-perimeter-line';
import { CadNumberFieldComponent } from './cad-number-field.component';
import { cadSidebarStyles } from './cad-sidebar-styles';
import { formatMeasure } from '../format-measure';
import { EditorStateService } from './editor-state.service';

const perimeterModes: { value: PerimeterMode; label: string; hint: string }[] = [
  { value: 'keepEnds', label: 'Manter extremos', hint: 'Os dois pontos ficam no lugar e a linha curva.' },
  { value: 'oneWay', label: 'Unidirecional', hint: 'O painel estica só para o lado do fim da linha.' },
  { value: 'bothWays', label: 'Bidirecional', hint: 'O painel estica igual para os dois lados.' },
];

/** Redefinir Perímetro: the new length of the selected edge and how the panel adapts to it. */
@Component({
  selector: 'mc-cad-tool-options-perimeter',
  imports: [CadNumberFieldComponent],
  template: `
    @let settings = state.settings;
    <mc-cad-number-field label="Comprimento" [value]="settings.perimeterLengthCm()" [min]="0" [max]="9999" [step]="0.1" [stepper]="true"
      (valueChange)="settings.perimeterLengthCm.set($event); message.set(null)" />
    <div class="perimeter-modes" role="radiogroup" aria-label="Como ajustar os pontos">
      @for (mode of modes; track mode.value) {
        <label class="perimeter-mode">
          <input type="radio" name="perimeter-mode" [value]="mode.value" [checked]="settings.perimeterMode() === mode.value"
            (change)="settings.perimeterMode.set(mode.value)" />
          <span><span class="perimeter-mode-name">{{ mode.label }}</span><span class="perimeter-mode-hint">{{ mode.hint }}</span></span>
        </label>
      }
    </div>
    @if (current() !== null) {
      <p class="sb-hint">Linha selecionada: {{ cm(current()!) }}</p>
    } @else {
      <p class="sb-hint">Clique numa linha reta para escolhê-la.</p>
    }
    <button type="button" class="sb-primary" [disabled]="current() === null || settings.perimeterLengthCm() <= 0" (click)="apply()">Redefinir</button>
    @if (message(); as note) {
      <p [class]="note.ok ? 'sb-note' : 'sb-error'" role="status">{{ note.text }}</p>
    }
  `,
  styles: [
    cadSidebarStyles,
    `
      :host { display: block; min-width: 0; }
      .perimeter-modes { display: flex; flex-direction: column; gap: 6px; margin: 8px 0 6px; }
      .perimeter-mode { display: flex; align-items: flex-start; gap: 6px; color: var(--mc-text); font: 12px var(--mc-font-body); cursor: pointer; }
      .perimeter-mode input { flex: 0 0 auto; width: 14px; height: 14px; margin: 1px 0 0; accent-color: var(--mc-brand); }
      .perimeter-mode-name { display: block; }
      .perimeter-mode-hint { display: block; color: var(--mc-text-secondary); font-size: 11px; line-height: 1.35; }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadToolOptionsPerimeterComponent {
  protected readonly state = inject(EditorStateService);
  protected readonly modes = perimeterModes;
  protected readonly message = signal<{ ok: boolean; text: string } | null>(null);

  /** Length of the selected edge or straight loose line, or null when none is selected. */
  protected readonly current = computed(() => {
    const selection = this.state.selection();
    const panel = this.state.selectedPanel();
    if (selection.kind === 'edge' && panel) return edgeLength(panel, selection.edge);
    const line = this.state.selectedLine();
    return line && isRedefinableLine(line) ? drawnLineLength(line) : null;
  });

  protected cm(value: number): string {
    return `${formatMeasure(value)} cm`;
  }

  protected apply(): void {
    const selection = this.state.selection();
    const panel = this.state.selectedPanel();
    const line = this.state.selectedLine();
    if (line && isRedefinableLine(line)) return this.applyToLine(line.id);
    if (selection.kind !== 'edge' || !panel) return;
    if (panel.locked) {
      this.message.set({ ok: false, text: 'Este painel está travado. Destrave na lista de Painéis.' });
      return;
    }
    const target = this.state.settings.perimeterLengthCm();
    const result = redefineEdgeLength(panel, selection.edge, target, this.state.settings.perimeterMode());
    if (!result.ok) {
      this.message.set({ ok: false, text: result.reason });
      return;
    }
    this.state.commit(updatePanel(this.state.doc(), panel.id, () => result.panel));
    this.message.set({ ok: true, text: `A linha agora mede ${this.cm(edgeLength(result.panel, selection.edge))}.` });
  }

  private applyToLine(lineId: string): void {
    const line = this.state.doc().lines.find((l) => l.id === lineId);
    if (!line) return;
    const result = redefineLineLength(line, this.state.settings.perimeterLengthCm(), this.state.settings.perimeterMode());
    if (!result.ok) {
      this.message.set({ ok: false, text: result.reason });
      return;
    }
    this.state.commit(updateLine(this.state.doc(), lineId, () => result.line));
    this.message.set({ ok: true, text: `A linha agora mede ${this.cm(drawnLineLength(result.line))}.` });
  }
}
