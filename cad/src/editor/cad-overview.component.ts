import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { sizeLineColor } from './pattern-grading';
import { EditorStateService } from './editor-state.service';

/**
 * The "Tamanhos" line shown under the Painéis list when nothing is selected: the molde's sizes with
 * the colour of each size line and the base size marked. Clicking it opens the Tabela de Medidas tool.
 */
@Component({
  selector: 'mc-cad-overview',
  template: `
    @let doc = state.doc();
    <button type="button" class="sizes-line" title="Editar na Tabela de Medidas" (click)="state.tool.set('sizeTable')">
      <span class="sizes-title">Tamanhos</span>
      <span class="sizes-list">
        @for (size of doc.sizes; track $index) {
          <span class="sizes-item" [class.sizes-base]="$index === doc.baseSize" [title]="$index === doc.baseSize ? 'Tamanho base' : ''">
            <span class="sizes-dot" [style.background]="color($index)"></span>{{ size }}
          </span>
        }
      </span>
    </button>
  `,
  styles: `
    :host { display: block; flex: 0 0 auto; min-width: 0; margin-top: 3px; background: var(--mc-surface); }
    .sizes-line {
      display: flex; align-items: center; gap: 8px; width: 100%; min-height: 34px; padding: 6px 10px;
      border: 0; background: transparent; color: var(--mc-text); font: 12px var(--mc-font-body); text-align: left; cursor: pointer;
    }
    .sizes-line:hover { background: var(--mc-surface-hover); }
    .sizes-line:focus-visible { outline: 2px solid var(--mc-brand); outline-offset: -2px; }
    .sizes-title { flex: 0 0 auto; font-weight: 600; }
    .sizes-list { display: flex; flex-wrap: wrap; gap: 4px 8px; min-width: 0; }
    .sizes-item { display: inline-flex; align-items: center; gap: 3px; color: var(--mc-text-secondary); }
    .sizes-base { color: var(--mc-brand); font-weight: 600; }
    .sizes-dot { width: 7px; height: 7px; border-radius: 50%; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadOverviewComponent {
  protected readonly state = inject(EditorStateService);

  protected color(index: number): string {
    return sizeLineColor(this.state.doc(), index);
  }
}
