import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { cadGradeNoticeFor, needsGradeSetupMessage } from './cad-grade-notice';
import { cadSidebarStyles } from './cad-sidebar-styles';
import { EditorStateService } from './editor-state.service';
import { removeGrading, removeSizes } from './pattern-sizes';
import { repositionSeparated, separateSizes } from './pattern-sizes-separate';

/**
 * The fixed buttons of the Gradação tools: Remover a Gradação, Separar todos os Tam. and Reposicionar
 * gradação, plus Remover / Separar Tam. Selecionados once sizes are ticked in the table (`checked`).
 */
@Component({
  selector: 'mc-cad-grade-actions',
  template: `
    @if (checked().length > 0) {
      <button type="button" class="sb-primary" (click)="removeChecked()">Remover Tam. Selecionados</button>
      <button type="button" class="sb-primary" (click)="separate(checked())">Separar Tam. Selecionados</button>
    }
    <button type="button" class="sb-primary" (click)="removeAll()">Remover a Gradação</button>
    <button type="button" class="sb-primary" (click)="separate(null)">Separar todos os Tam.</button>
    <button type="button" class="sb-primary" (click)="reposition()">Reposicionar gradação</button>
  `,
  styles: [cadSidebarStyles, `:host { display: block; min-width: 0; } .sb-primary { margin-top: 8px; height: 26px; }`],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadGradeActionsComponent {
  private readonly state = inject(EditorStateService);
  private readonly notice = cadGradeNoticeFor(this.state);
  /** Indexes of the sizes ticked in the table. */
  readonly checked = input<number[]>([]);
  /** The ticks were used (sizes removed or separated), so the table clears them. */
  readonly applied = output<void>();

  protected readonly panelId = computed(() => this.state.selectedPanel()?.id ?? null);

  protected removeAll(): void {
    const doc = this.state.doc();
    if (doc.sizes.length === 0) this.notice.show('O molde já está sem grade.', 'error');
    else this.state.commit(removeGrading(doc));
    this.applied.emit();
  }

  protected removeChecked(): void {
    const doc = this.state.doc();
    const next = removeSizes(doc, this.checked());
    if (next === doc) this.notice.show('O molde precisa de pelo menos um tamanho. Use Remover a Gradação para ficar sem grade.', 'error');
    else this.state.commit(next);
    this.applied.emit();
  }

  /** Separar todos os Tam. (`null`) or Separar Tam. Selecionados: the selected panel becomes one panel per size. */
  protected separate(sizeIndexes: number[] | null): void {
    const id = this.panelId();
    const doc = this.state.doc();
    const next = id ? separateSizes(doc, id, sizeIndexes ?? undefined) : doc;
    if (next === doc) {
      this.notice.show(!id ? 'Selecione um painel para separar os tamanhos.' : needsGradeSetupMessage, 'error');
      return;
    }
    this.state.commit(next);
    this.state.selection.set({ kind: 'none' });
    this.notice.show('Grades separadas com sucesso.');
    this.applied.emit();
  }

  protected reposition(): void {
    const doc = this.state.doc();
    const next = repositionSeparated(doc, this.panelId() ?? undefined);
    if (next === doc) this.notice.show('Não há painéis separados para reposicionar. Eles têm o nome no formato NOME-tamanho.', 'error');
    else this.state.commit(next);
  }
}
