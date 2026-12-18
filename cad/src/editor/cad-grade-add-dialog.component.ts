import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core';
import { CadIconComponent } from './cad-icon.component';
import { EditorStateService } from './editor-state.service';
import { addSize, gradeColorChoices, validateNewSize } from './pattern-sizes';

/** "Adicionar Grade": a name and one of the 17 colours; Salvar stays disabled until both are valid. */
@Component({
  selector: 'mc-cad-grade-add-dialog',
  imports: [CadIconComponent],
  template: `
    <div class="mc-dialog-layer">
      <div class="mc-dialog-backdrop" (click)="closed.emit()"></div>
      <form class="mc-dialog grade-dialog" role="dialog" aria-modal="true" aria-labelledby="grade-add-title"
        (submit)="$event.preventDefault(); save()" (keydown.escape)="closed.emit()">
        <button type="button" class="mc-dialog-close" title="Fechar" aria-label="Fechar" (click)="closed.emit()">
          <mc-cad-icon name="x" [size]="16" />
        </button>
        <h2 id="grade-add-title" class="grade-dialog-title">Adicionar Grade</h2>
        <label class="mc-line-field grade-dialog-field">
          <span class="mc-line-field-label">Tamanho<span class="mc-line-field-required">*</span></span>
          <input class="mc-line-field-input" name="sizeName" autocomplete="off" maxlength="12" [value]="name()" (input)="name.set($any($event.target).value)" />
        </label>
        <p class="grade-dialog-label" id="grade-add-colors">Cor</p>
        <div class="grade-colors" role="radiogroup" aria-labelledby="grade-add-colors">
          @for (choice of colors; track choice) {
            <button type="button" class="grade-color" role="radio" [class.grade-color-on]="choice === color()" [attr.aria-checked]="choice === color()"
              [attr.aria-label]="'Cor ' + choice" [style.background]="choice" (click)="color.set(choice)"></button>
          }
        </div>
        @if (!check().ok && name().trim() && color()) {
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
    .grade-dialog-label { margin: 0 0 8px; color: var(--mc-text-secondary); font: 12px var(--mc-font-body); }
    .grade-colors { display: grid; grid-template-columns: repeat(6, 36px); gap: 10px; margin-bottom: 20px; }
    .grade-color { width: 36px; height: 36px; padding: 0; border: 2px solid transparent; border-radius: 50%; cursor: pointer; }
    .grade-color-on { border-color: var(--mc-text); box-shadow: inset 0 0 0 2px #fff; }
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
export class CadGradeAddDialogComponent {
  private readonly state = inject(EditorStateService);
  readonly closed = output<void>();
  protected readonly colors = gradeColorChoices;
  protected readonly name = signal('');
  protected readonly color = signal<string | null>(null);
  protected readonly check = computed(() => validateNewSize(this.state.doc(), this.name(), this.color()));
  protected readonly reason = computed(() => {
    const check = this.check();
    return check.ok ? '' : check.reason;
  });

  protected save(): void {
    if (!this.check().ok) return;
    this.state.commit(addSize(this.state.doc(), this.name(), this.color()));
    this.closed.emit();
  }
}
