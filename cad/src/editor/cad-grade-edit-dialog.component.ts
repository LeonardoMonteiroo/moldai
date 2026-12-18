import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { CadIconComponent } from './cad-icon.component';
import { EditorStateService } from './editor-state.service';
import { renameSize, setBase, validateSizeName } from './pattern-sizes';

/** "Editar Grade": the size's name and "Definir como Base"; Salvar applies both as one undo step. */
@Component({
  selector: 'mc-cad-grade-edit-dialog',
  imports: [CadIconComponent],
  template: `
    <div class="mc-dialog-layer">
      <div class="mc-dialog-backdrop" (click)="closed.emit()"></div>
      <form class="mc-dialog grade-dialog" role="dialog" aria-modal="true" aria-labelledby="grade-edit-title"
        (submit)="$event.preventDefault(); save()" (keydown.escape)="closed.emit()">
        <button type="button" class="mc-dialog-close" title="Fechar" aria-label="Fechar" (click)="closed.emit()">
          <mc-cad-icon name="x" [size]="16" />
        </button>
        <h2 id="grade-edit-title" class="grade-dialog-title">Editar Grade</h2>
        <label class="mc-line-field grade-dialog-field">
          <span class="mc-line-field-label">Tamanho<span class="mc-line-field-required">*</span></span>
          <input class="mc-line-field-input" name="sizeName" autocomplete="off" maxlength="12" [value]="name()" (input)="typedName.set($any($event.target).value)" />
        </label>
        <label class="grade-base">
          <input type="checkbox" name="makeBase" [checked]="makeBase()" [disabled]="alreadyBase()" (change)="ticked.set($any($event.target).checked)" />
          Definir como Base
        </label>
        @if (!check().ok) {
          <p class="grade-dialog-error" role="alert">{{ reason() }}</p>
        }
        <div class="grade-dialog-actions">
          <button type="submit" class="grade-dialog-save" [disabled]="!check().ok"><mc-cad-icon name="save" [size]="16" />Salvar</button>
        </div>
      </form>
    </div>
  `,
  styles: `
    .grade-dialog { box-sizing: border-box; width: 360px; padding: 24px 24px 22px; font: 400 12px var(--mc-font-body); color: var(--mc-text); }
    .grade-dialog-title { margin: 0 0 24px; font-size: 21px; font-weight: 600; line-height: 26px; }
    .grade-dialog-field { margin-bottom: 19px; }
    .grade-base { display: flex; align-items: center; gap: 8px; margin-bottom: 20px; font: 12px var(--mc-font-body); cursor: pointer; }
    .grade-base input { width: 15px; height: 15px; margin: 0; accent-color: var(--mc-brand); }
    .grade-dialog-error { margin: -8px 0 14px; color: #EB5757; font: 11px/1.45 var(--mc-font-body); }
    .grade-dialog-actions { display: flex; justify-content: flex-end; }
    .grade-dialog-save {
      display: inline-flex; align-items: center; gap: 8px; height: 32px; padding: 0 15px; border: 0; border-radius: 6px;
      background: var(--mc-brand); color: #fff; font: 600 12px var(--mc-font-body); cursor: pointer;
    }
    .grade-dialog-save:hover:not(:disabled) { background: var(--mc-brand-hover-soft); }
    .grade-dialog-save:disabled { background: var(--mc-surface-alt); color: var(--mc-text-disabled); cursor: default; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadGradeEditDialogComponent {
  private readonly state = inject(EditorStateService);
  /** Index of the size being edited. */
  readonly index = input.required<number>();
  readonly closed = output<void>();
  // Until the person types or ticks, the fields show the size as it is now.
  protected readonly typedName = signal<string | null>(null);
  protected readonly ticked = signal<boolean | null>(null);
  protected readonly alreadyBase = computed(() => this.state.doc().baseSize === this.index());
  protected readonly name = computed(() => this.typedName() ?? this.state.doc().sizes[this.index()] ?? '');
  protected readonly makeBase = computed(() => this.ticked() ?? this.alreadyBase());
  protected readonly check = computed(() => validateSizeName(this.state.doc(), this.index(), this.name()));
  protected readonly reason = computed(() => {
    const check = this.check();
    return check.ok ? '' : check.reason;
  });

  protected save(): void {
    if (!this.check().ok) return;
    let next = renameSize(this.state.doc(), this.index(), this.name());
    if (this.makeBase()) next = setBase(next, this.index());
    this.state.commit(next);
    this.closed.emit();
  }
}
