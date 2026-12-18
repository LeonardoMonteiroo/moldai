import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { EditorStateService } from './editor-state.service';
import { cadMeasureCheckFor } from './cad-measure-check-state';
import { checkRowValue, checkSumValue, formatMeasureValue, measureColumnColor, measureColumns, parseMeasureInput } from './cad-measure-math';
import { CadFloatingBoxDirective } from './cad-floating-box.directive';
import { cadMeasureFloatingStyles } from './cad-measure-floating-styles';
import { CadIconComponent } from './cad-icon.component';
import { CadSidebarSwitchComponent } from './cad-sidebar-switch.component';

/**
 * "Conferência de Medidas": the floating box Fita Métrica opens. One column per size; a double click
 * on a panel segment adds a row with its length in every size, and the last row adds everything up.
 * Its rows are transient (cad-measure-check-state.ts); the saved ones are the Tabela de Medidas.
 */
@Component({
  selector: 'mc-cad-measure-check-panel',
  imports: [CadFloatingBoxDirective, CadIconComponent, CadSidebarSwitchComponent],
  template: `
    @if (visible()) {
      <section class="floating" mcCadFloatingBox aria-label="Conferência de Medidas">
        <div class="floating-head" data-drag-handle>
          <h2 class="floating-title">Conferência de Medidas</h2>
          <button type="button" class="floating-icon" [attr.aria-pressed]="check.pinned()" [title]="check.pinned() ? 'Destravar: o quadro fecha ao trocar de ferramenta' : 'Travar: mantém o quadro aberto ao trocar de ferramenta'"
            [attr.aria-label]="check.pinned() ? 'Destravar quadro' : 'Travar quadro'" (click)="check.pinned.set(!check.pinned())">
            <mc-cad-icon [name]="check.pinned() ? 'lock' : 'unlock'" [size]="15" />
          </button>
          <button type="button" class="floating-icon" [attr.aria-expanded]="!check.collapsed()" [title]="check.collapsed() ? 'Expandir' : 'Recolher'"
            [attr.aria-label]="check.collapsed() ? 'Expandir quadro' : 'Recolher quadro'" (click)="check.collapsed.set(!check.collapsed())">
            <span [class.flip]="!check.collapsed()" class="chevron"><mc-cad-icon name="chevron-down" [size]="15" /></span>
          </button>
        </div>
        @if (!check.collapsed()) {
          <div class="grid grid-head" [style.grid-template-columns]="template()">
            <span></span>
            @for (column of columns(); track column.index) {
              <span class="badge" [style.background]="color(column)">{{ column.name }}</span>
            }
          </div>
          @for (row of rowViews(); track row.id) {
            <div class="grid" [style.grid-template-columns]="template()">
              <div class="cell cell-label">
                <span>{{ row.label }}</span>
                <button type="button" class="floating-icon" title="Remover linha" [attr.aria-label]="'Remover linha ' + row.label" (click)="check.remove(row.id)">
                  <mc-cad-icon name="x" [size]="12" />
                </button>
              </div>
              @for (cell of row.cells; track cell.index) {
                @if (row.manual) {
                  <input class="value-input" inputmode="decimal" placeholder="0" [value]="cell.typed" [attr.aria-label]="row.label + ', ' + cell.name"
                    (change)="setManual(row.id, cell.index, $any($event.target).value)" (keydown.enter)="$any($event.target).blur()" />
                } @else {
                  <span class="cell">{{ cell.text }}</span>
                }
              }
            </div>
          }
          <div class="grid row-sum" [style.grid-template-columns]="template()">
            <span class="cell cell-label">{{ rowViews().length ? 'Soma' : 'Sem medidas' }}</span>
            @for (text of sums(); track $index) {
              <span class="cell">{{ text }}</span>
            }
          </div>
          @if (!rowViews().length) {
            <p class="empty">Dê um duplo clique num segmento de painel para somar o comprimento dele em cada tamanho.</p>
          }
          <mc-cad-sidebar-switch label="Exibir apenas tamanho Base" [checked]="check.baseOnly()" (checkedChange)="check.baseOnly.set($event)" />
          <div class="floating-actions">
            <button type="button" class="floating-button floating-button-danger" title="Limpar linhas" aria-label="Limpar linhas" [disabled]="!rowViews().length" (click)="check.clear()">
              <mc-cad-icon name="trash" [size]="14" />
            </button>
            <button type="button" class="floating-button" (click)="check.addManual(state.doc())"><mc-cad-icon name="plus" [size]="14" />Novo Valor</button>
          </div>
        }
      </section>
    }
  `,
  styles: [cadMeasureFloatingStyles, `.chevron { display: inline-flex; }`],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadMeasureCheckPanelComponent {
  protected readonly state = inject(EditorStateService);
  protected readonly check = cadMeasureCheckFor(this.state);
  protected readonly color = measureColumnColor;
  protected readonly visible = computed(() => this.check.shown() && (this.state.tool() === 'measure' || this.check.pinned()));
  protected readonly columns = computed(() => measureColumns(this.state.doc(), this.check.baseOnly()));
  protected readonly template = computed(() => `minmax(78px, 1.5fr) repeat(${this.columns().length}, minmax(0, 1fr))`);
  protected readonly rowViews = computed(() => {
    const doc = this.state.doc();
    const columns = this.columns();
    return this.check.rows().map((row) => ({
      id: row.id,
      label: row.label,
      manual: !row.ref,
      cells: columns.map((column) => ({
        index: column.index,
        name: column.name,
        text: formatMeasureValue(checkRowValue(row, column.index, doc)),
        typed: row.manual[column.index] === null || row.manual[column.index] === undefined ? '' : String(row.manual[column.index]).replace('.', ','),
      })),
    }));
  });
  protected readonly sums = computed(() => {
    const doc = this.state.doc();
    const rows = this.check.rows();
    return this.columns().map((column) => formatMeasureValue(checkSumValue(rows, column.index, doc)));
  });

  constructor() {
    // Leaving Fita Métrica closes the box and forgets its rows, unless it is pinned.
    effect(() => {
      if (this.state.tool() !== 'measure') this.check.closeUnlessPinned();
    });
  }

  protected setManual(rowId: string, sizeIndex: number, text: string): void {
    this.check.setManual(rowId, sizeIndex, parseMeasureInput(text));
  }
}
