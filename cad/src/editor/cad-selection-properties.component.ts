import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { type PatternPanel, edgeLength } from './pattern-model';
import { setAllowance, setCurve, toggleFold, updatePanel, updateText } from './pattern-operations';
import { CadSidebarSectionComponent } from './cad-sidebar-section.component';
import { CadNumberFieldComponent } from './cad-number-field.component';
import { cadSidebarStyles } from './cad-sidebar-styles';
import { formatMeasure } from '../format-measure';
import { EditorStateService } from './editor-state.service';
import { CadCommandsService } from './cad-commands.service';

/** Sidebar block for a selected text or a selected edge (line) of a panel. */
@Component({
  selector: 'mc-cad-selection-properties',
  imports: [CadSidebarSectionComponent, CadNumberFieldComponent],
  template: `
    @let selection = state.selection();
    @if (selection.kind === 'text' && selectedText(); as text) {
      <mc-cad-sidebar-section title="Texto">
        <label class="text-label" for="cad-text-content">Conteúdo</label>
        <textarea id="cad-text-content" class="text-area" rows="3" [value]="text.text" (change)="changeText($any($event.target).value)"></textarea>
        <mc-cad-number-field label="Tamanho da letra" [value]="text.size" [min]="0.5" [max]="30" [step]="0.5" [stepper]="true" (valueChange)="changeTextSize($event)" />
        <button type="button" class="sb-secondary sb-danger" (click)="commands.remove()">Remover texto</button>
      </mc-cad-sidebar-section>
    }
    @if (selection.kind === 'edge' && panel(); as p) {
      <mc-cad-sidebar-section [title]="'Linha ' + (selection.edge + 1)">
        <dl class="sb-stats">
          <dt>Comprimento</dt><dd>{{ cm(edgeLength(p, selection.edge)) }}</dd>
          <dt>Tipo</dt><dd>{{ p.curves[selection.edge] ? 'Curva' : 'Reta' }}</dd>
          @if (p.foldEdge === selection.edge) {
            <dt>Dobra</dt><dd>Sim</dd>
          }
        </dl>
        <mc-cad-number-field label="Margem desta linha" [value]="p.allowances[selection.edge]" [min]="0" [max]="20" [step]="0.1" [stepper]="true"
          [stacked]="true" [disabled]="p.locked" (valueChange)="change(p, setAllowance($event, selection.edge))" />
        @if (p.curves[selection.edge]) {
          <button type="button" class="sb-secondary" [disabled]="p.locked" (click)="change(p, straighten(selection.edge))">Deixar reta</button>
        } @else {
          <button type="button" class="sb-secondary" [disabled]="p.locked" (click)="change(p, fold(selection.edge))">
            {{ p.foldEdge === selection.edge ? 'Tirar dobra' : 'Marcar como dobra' }}
          </button>
        }
      </mc-cad-sidebar-section>
    }
  `,
  styles: [
    cadSidebarStyles,
    `
      :host { display: block; min-width: 0; }
      .text-label { display: block; margin-bottom: 4px; color: var(--mc-text); font: 12px var(--mc-font-body); }
      .text-area {
        box-sizing: border-box; width: 100%; margin-bottom: 6px; padding: 6px 8px; border: 1px solid var(--mc-border); border-radius: 6px;
        color: var(--mc-text); font: 12px var(--mc-font-body); resize: vertical;
      }
      .text-area:focus { border-color: var(--mc-brand); outline: none; }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadSelectionPropertiesComponent {
  protected readonly state = inject(EditorStateService);
  protected readonly commands = inject(CadCommandsService);
  protected readonly panel = this.state.selectedPanel;
  protected readonly selectedText = computed(() => {
    const selection = this.state.selection();
    return selection.kind === 'text' ? (this.state.doc().texts.find((t) => t.id === selection.textId) ?? null) : null;
  });
  protected readonly edgeLength = edgeLength;

  protected cm(value: number): string {
    return `${formatMeasure(value)} cm`;
  }

  protected setAllowance(amount: number, edge: number) {
    return (p: PatternPanel) => setAllowance(p, amount, edge);
  }

  protected straighten(edge: number) {
    return (p: PatternPanel) => setCurve(p, edge, null);
  }

  protected fold(edge: number) {
    return (p: PatternPanel) => toggleFold(p, edge);
  }

  protected change(panel: PatternPanel, change: (p: PatternPanel) => PatternPanel): void {
    this.state.commit(updatePanel(this.state.doc(), panel.id, change));
  }

  protected changeText(value: string): void {
    const selection = this.state.selection();
    if (selection.kind === 'text' && value.trim()) this.state.commit(updateText(this.state.doc(), selection.textId, (t) => ({ ...t, text: value })));
  }

  protected changeTextSize(size: number): void {
    const selection = this.state.selection();
    if (selection.kind === 'text') this.state.commit(updateText(this.state.doc(), selection.textId, (t) => ({ ...t, size })));
  }
}
