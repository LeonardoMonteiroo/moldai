import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { EditorStateService } from './editor-state.service';
import { formatMeasureValue, measureColumnColor, measureColumns, parseMeasureInput } from './cad-measure-math';
import {
  type MeasureDraft,
  addMeasureRow,
  addMeasureSource,
  canSaveMeasure,
  draftValue,
  emptyMeasureDraft,
  measureRowValue,
  removeMeasureRow,
  removeMeasureSource,
  setDraftManualValue,
  updateMeasureSource,
} from './cad-measure-table-model';
import { CadFloatingBoxDirective } from './cad-floating-box.directive';
import { cadMeasureFloatingStyles } from './cad-measure-floating-styles';
import { CadIconComponent } from './cad-icon.component';
import { CadSidebarSwitchComponent } from './cad-sidebar-switch.component';

/**
 * "Tabela de Medidas" (tool D): the floating table of the molde's saved measures (doc.measures) and
 * the "Nova Medida" form. The sizes themselves are edited in the tool's sidebar section.
 */
@Component({
  selector: 'mc-cad-measure-table',
  imports: [CadFloatingBoxDirective, CadIconComponent, CadSidebarSwitchComponent],
  template: `
    @if (visible()) {
      <section class="floating" mcCadFloatingBox [attr.aria-label]="form() ? 'Nova Medida' : 'Tabela de Medidas'">
        <div class="floating-head" data-drag-handle>
          <h2 class="floating-title" [class.title-big]="form()">{{ form() ? 'Nova Medida' : 'Tabela de Medidas' }}</h2>
          @if (form()) {
            <button type="button" class="floating-icon" title="Fechar" aria-label="Fechar formulário" (click)="form.set(null)"><mc-cad-icon name="x" [size]="15" /></button>
          }
        </div>
        @if (form(); as draft) {
          <label class="field-label" for="measure-name">Nome da medida*</label>
          <input id="measure-name" class="value-input name-input" placeholder="Medida" maxlength="60" [value]="draft.name" (input)="setName($any($event.target).value)" />
          <div class="grid grid-head" [style.grid-template-columns]="template()">
            @for (column of columns(); track column.index) {
              <span class="badge" [style.background]="color(column)">{{ column.isBase ? 'BASE' : column.name }}</span>
            }
          </div>
          <div class="grid" [style.grid-template-columns]="template()">
            @for (column of columns(); track column.index) {
              <input class="value-input" inputmode="decimal" placeholder="0" [readOnly]="draft.useOutline" [attr.aria-label]="'Valor em ' + column.name"
                [value]="draft.useOutline ? valueText(draft, column.index) : typedText(draft, column.index)"
                (change)="setValue(column.index, $any($event.target).value)" (keydown.enter)="$any($event.target).blur()" />
            }
          </div>
          <mc-cad-sidebar-switch label="Exibir apenas tamanho Base" [checked]="baseOnly()" (checkedChange)="baseOnly.set($event)" />
          <mc-cad-sidebar-switch label="Utilizar o contorno do Painel" [checked]="draft.useOutline" (checkedChange)="toggleOutline($event)" />
          @if (draft.useOutline) {
            @for (source of draft.sources; track $index) {
              <div class="source-row">
                <select class="source-select" [attr.aria-label]="'Painel da fonte ' + ($index + 1)" (change)="pickPanel($index, $any($event.target).value)">
                  @for (panel of panels(); track panel.id) {
                    <option [value]="panel.id" [selected]="panel.id === source.panelId">{{ panel.name }}</option>
                  }
                </select>
                <select class="source-select" [attr.aria-label]="'Segmento da fonte ' + ($index + 1)" (change)="pickEdge($index, $any($event.target).value)">
                  <option value="all" [selected]="source.edge === null">Contorno todo</option>
                  @for (edge of edgesOf(source.panelId); track edge) {
                    <option [value]="edge" [selected]="source.edge === edge">Segmento {{ edge + 1 }}</option>
                  }
                </select>
                <button type="button" class="floating-icon" title="Remover fonte" aria-label="Remover fonte" (click)="update(removeSource($index))"><mc-cad-icon name="x" [size]="12" /></button>
              </div>
            }
            @if (!panels().length) {
              <p class="empty">Não há painéis na mesa.</p>
            }
          }
          <div class="floating-actions">
            <button type="button" class="floating-button floating-button-soft" title="Somar outro painel ou segmento" aria-label="Somar outro painel ou segmento" (click)="addSource()">
              <mc-cad-icon name="plus" [size]="14" />
            </button>
            <button type="button" class="floating-button" [disabled]="!canSave(draft)" (click)="save(draft)">Salvar</button>
          </div>
        } @else {
          <div class="grid grid-head" [style.grid-template-columns]="template()">
            <span></span>
            @for (column of columns(); track column.index) {
              <span class="badge" [style.background]="color(column)">{{ column.name }}</span>
            }
          </div>
          @for (row of rowViews(); track row.id) {
            <div class="grid" [style.grid-template-columns]="template()">
              <div class="cell cell-label">
                <span>{{ row.name }}</span>
                <button type="button" class="floating-icon" title="Excluir medida" [attr.aria-label]="'Excluir medida ' + row.name" (click)="remove(row.id)">
                  <mc-cad-icon name="trash" [size]="12" />
                </button>
              </div>
              @for (text of row.values; track $index) {
                <span class="cell">{{ text }}</span>
              }
            </div>
          }
          @if (!rowViews().length) {
            <p class="empty">Nenhuma medida ainda. Use Nova Medida para guardar o comprimento de um contorno em cada tamanho.</p>
          }
          <mc-cad-sidebar-switch label="Exibir apenas tamanho Base" [checked]="baseOnly()" (checkedChange)="baseOnly.set($event)" />
          <div class="floating-actions">
            <button type="button" class="floating-button" (click)="openForm()"><mc-cad-icon name="plus" [size]="14" />Nova Medida</button>
          </div>
        }
      </section>
    }
  `,
  styles: [
    cadMeasureFloatingStyles,
    `
      .title-big { font-size: 18px; }
      .field-label { margin-top: 10px; font: 500 11px var(--mc-font-body); }
      .name-input { margin-top: 2px; text-align: left; }
      .source-row { display: flex; align-items: center; gap: 6px; margin-top: 6px; }
      .source-select { flex: 1 1 0; min-width: 0; height: 28px; border: 1px solid var(--mc-border); border-radius: 6px; background: var(--mc-surface); color: var(--mc-text); font: 12px var(--mc-font-body); }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadMeasureTableComponent {
  protected readonly state = inject(EditorStateService);
  protected readonly color = measureColumnColor;
  /** The "Nova Medida" form, or null while the list shows. */
  protected readonly form = signal<MeasureDraft | null>(null);
  protected readonly baseOnly = signal(false);
  protected readonly visible = computed(() => this.state.tool() === 'sizeTable');
  protected readonly panels = computed(() => this.state.doc().panels);
  protected readonly columns = computed(() => measureColumns(this.state.doc(), this.baseOnly()));
  protected readonly template = computed(() => {
    const columns = this.columns().length;
    return this.form() ? `repeat(${columns}, minmax(0, 1fr))` : `minmax(78px, 1.5fr) repeat(${columns}, minmax(0, 1fr))`;
  });
  protected readonly rowViews = computed(() => {
    const doc = this.state.doc();
    const columns = this.columns();
    return doc.measures.map((row) => ({ id: row.id, name: row.name, values: columns.map((column) => formatMeasureValue(measureRowValue(row, column.index, doc))) }));
  });
  protected readonly canSave = canSaveMeasure;
  protected readonly removeSource = (index: number) => removeMeasureSource(this.form()!, index);

  protected openForm(): void {
    this.form.set(emptyMeasureDraft(this.state.doc()));
  }

  protected update(draft: MeasureDraft): void {
    this.form.set(draft);
  }

  protected setName(name: string): void {
    this.form.update((draft) => (draft ? { ...draft, name } : draft));
  }

  protected setValue(sizeIndex: number, text: string): void {
    this.form.update((draft) => (draft && !draft.useOutline ? setDraftManualValue(draft, sizeIndex, parseMeasureInput(text)) : draft));
  }

  /** Turning the outline on starts with the selected panel, so the value shows at once. */
  protected toggleOutline(on: boolean): void {
    const draft = this.form();
    if (!draft) return;
    if (!on) this.form.set({ ...draft, useOutline: false });
    else if (draft.sources.length) this.form.set({ ...draft, useOutline: true });
    else this.addSource();
  }

  /** The "+" button: another panel joins the sum (it also turns the outline on). */
  protected addSource(): void {
    const draft = this.form();
    if (draft) this.form.set(addMeasureSource(draft, this.state.doc(), this.state.selectedPanel()?.id));
  }

  protected pickPanel(index: number, panelId: string): void {
    this.form.update((draft) => (draft ? updateMeasureSource(draft, index, { panelId, edge: null }) : draft));
  }

  protected pickEdge(index: number, value: string): void {
    this.form.update((draft) => {
      const source = draft?.sources[index];
      return draft && source ? updateMeasureSource(draft, index, { panelId: source.panelId, edge: value === 'all' ? null : Number(value) }) : draft;
    });
  }

  protected edgesOf(panelId: string): number[] {
    const panel = this.state.doc().panels.find((candidate) => candidate.id === panelId);
    return panel ? panel.points.map((_, edge) => edge) : [];
  }

  protected valueText(draft: MeasureDraft, sizeIndex: number): string {
    return formatMeasureValue(draftValue(draft, sizeIndex, this.state.doc()));
  }

  protected typedText(draft: MeasureDraft, sizeIndex: number): string {
    const value = draft.manual[sizeIndex];
    return value === null || value === undefined ? '' : String(value).replace('.', ',');
  }

  protected save(draft: MeasureDraft): void {
    const doc = this.state.doc();
    const next = addMeasureRow(doc, draft);
    if (next === doc) return;
    this.state.commit(next);
    this.form.set(null);
  }

  protected remove(id: string): void {
    this.state.commit(removeMeasureRow(this.state.doc(), id));
  }
}
