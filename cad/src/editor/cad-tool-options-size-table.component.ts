import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { addSize, nextSizeName, removeSize, renameSize, setBaseSize } from './cad-tool-options-size-table';
import { CadSidebarIconComponent } from './cad-sidebar-icon.component';
import { cadSidebarStyles } from './cad-sidebar-styles';
import { sizeLineColor } from './pattern-grading';
import { EditorStateService } from './editor-state.service';

/** Tabela de Medidas: rename, add and remove the molde's sizes and choose the base size. */
@Component({
  selector: 'mc-cad-tool-options-size-table',
  imports: [CadSidebarIconComponent],
  template: `
    @let doc = state.doc();
    <p class="sb-hint size-help">Do menor para o maior. A base é o tamanho em que os painéis estão desenhados.</p>
    <ul class="size-rows">
      @for (size of doc.sizes; track $index) {
        <li class="size-row">
          <input type="radio" name="base-size" class="size-base" [checked]="$index === doc.baseSize" [attr.aria-label]="'Usar ' + size + ' como tamanho base'"
            [title]="'Tamanho base'" (change)="state.commit(setBase(doc, $index))" />
          <span class="size-dot" [style.background]="color($index)"></span>
          <input class="sb-text-input" maxlength="12" [value]="size" [attr.aria-label]="'Nome do tamanho ' + ($index + 1)"
            (change)="rename($index, $any($event.target))" (keydown.enter)="$any($event.target).blur()" />
          @if ($index === doc.baseSize) {
            <span class="size-tag">base</span>
          }
          <button type="button" class="sb-icon-button" title="Remover tamanho" [attr.aria-label]="'Remover tamanho ' + size" [disabled]="doc.sizes.length <= 1"
            (click)="state.commit(remove(doc, $index))">
            <mc-cad-sidebar-icon name="trash" [size]="13" />
          </button>
        </li>
      }
    </ul>
    <button type="button" class="sb-secondary" (click)="state.commit(add(doc, nextName(doc)))">Adicionar tamanho</button>
  `,
  styles: [
    cadSidebarStyles,
    `
      :host { display: block; min-width: 0; }
      .size-help { margin-bottom: 6px; }
      .size-rows { display: flex; flex-direction: column; gap: 2px; margin: 0; padding: 0; list-style: none; }
      .size-row { display: flex; align-items: center; gap: 6px; min-width: 0; height: 30px; }
      .size-base { flex: 0 0 auto; width: 14px; height: 14px; margin: 0; accent-color: var(--mc-brand); cursor: pointer; }
      .size-dot { flex: 0 0 auto; width: 8px; height: 8px; border-radius: 50%; }
      .size-tag { flex: 0 0 auto; color: var(--mc-brand); font: 600 9px var(--mc-font-body); text-transform: uppercase; }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadToolOptionsSizeTableComponent {
  protected readonly state = inject(EditorStateService);
  protected readonly setBase = setBaseSize;
  protected readonly remove = removeSize;
  protected readonly add = addSize;
  protected readonly nextName = nextSizeName;

  protected color(index: number): string {
    return sizeLineColor(this.state.doc(), index);
  }

  protected rename(index: number, field: HTMLInputElement): void {
    const doc = this.state.doc();
    const next = renameSize(doc, index, field.value);
    if (next === doc) field.value = doc.sizes[index];
    else this.state.commit(next);
  }
}
