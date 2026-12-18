import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { CadGradeActionsComponent } from './cad-grade-actions.component';
import { CadGradeAddDialogComponent } from './cad-grade-add-dialog.component';
import { CadGradeEditDialogComponent } from './cad-grade-edit-dialog.component';
import { CadSidebarIconComponent } from './cad-sidebar-icon.component';
import { formatDecimal, parseDecimal } from './cad-sidebar-format';
import { cadSidebarStyles } from './cad-sidebar-styles';
import { EditorStateService } from './editor-state.service';
import { pointDisplacement, withPointSizeOffset } from './pattern-grade-offsets';
import { sizeLineColor } from './pattern-grading';
import { updatePanel } from './pattern-operations';
import { reorderSizes } from './pattern-sizes';

/** Colour of the base size's pill when the person has not chosen one (the original paints BASE dark purple). */
const basePillColor = '#53427E';

/**
 * The Gradação tool's table: "Tamanho | X | Y". With a point selected, each size but the base has X and
 * Y (cm) for where that point is in that size, from its place in the base size. Each row has a handle
 * to reorder, a checkbox and a pencil (Editar Grade); the buttons underneath are in cad-grade-actions.
 */
@Component({
  selector: 'mc-cad-grade-table',
  imports: [CadGradeActionsComponent, CadGradeAddDialogComponent, CadGradeEditDialogComponent, CadSidebarIconComponent],
  template: `
    @let doc = state.doc();
    <div class="grade-head"><span>Tamanho</span><span>X</span><span>Y</span></div>
    <ul class="grade-rows" aria-label="Tamanhos do molde">
      @for (size of doc.sizes; track $index) {
        <li class="grade-row" (dragover)="$event.preventDefault()" (drop)="dropOn($index)">
          <span class="grade-handle" draggable="true" title="Arraste para reordenar" aria-label="Reordenar tamanho"
            (dragstart)="dragFrom.set($index)" (dragend)="dragFrom.set(null)">
            <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 9l4-4 4 4M8 15l4 4 4-4"/></svg>
          </span>
          <input type="checkbox" class="grade-check" [checked]="checked().includes($index)" [attr.aria-label]="'Marcar ' + size"
            (change)="toggleChecked($index, $any($event.target).checked)" />
          <span class="grade-pill" [class.grade-pill-base]="$index === doc.baseSize" [style.background]="pillColor($index)"
            [title]="$index === doc.baseSize ? 'Tamanho base' : ''">{{ size }}</span>
          @if ($index !== doc.baseSize) {
            <input class="grade-field" inputmode="decimal" autocomplete="off" [attr.aria-label]="'X em ' + size" [disabled]="!canEdit()"
              [value]="shown($index, 'x')" (change)="setValue($index, 'x', $any($event.target))" (keydown.enter)="$any($event.target).blur()" />
            <input class="grade-field" inputmode="decimal" autocomplete="off" [attr.aria-label]="'Y em ' + size" [disabled]="!canEdit()"
              [value]="shown($index, 'y')" (change)="setValue($index, 'y', $any($event.target))" (keydown.enter)="$any($event.target).blur()" />
          }
          <button type="button" class="sb-icon-button grade-edit" title="Editar grade" [attr.aria-label]="'Editar ' + size" (click)="editing.set($index)">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3"/></svg>
          </button>
        </li>
      }
    </ul>
    @if (doc.sizes.length === 0) {
      <p class="sb-hint">Sem grade. Use Adicionar Grade para criar o primeiro tamanho.</p>
    }
    <button type="button" class="grade-add" (click)="adding.set(true)"><mc-cad-sidebar-icon name="plus" [size]="14" />Adicionar Grade</button>
    <mc-cad-grade-actions [checked]="checked()" (applied)="checked.set([])" />
    @if (adding()) {
      <mc-cad-grade-add-dialog (closed)="adding.set(false)" />
    }
    @if (editing() !== null) {
      <mc-cad-grade-edit-dialog [index]="editing()!" (closed)="editing.set(null)" />
    }
  `,
  styles: [
    cadSidebarStyles,
    `
      :host { display: block; min-width: 0; }
      .grade-head {
        display: grid; grid-template-columns: 12px 16px 58px 1fr 1fr 22px; gap: 6px; align-items: center; height: 30px; margin-bottom: 6px;
        padding: 0 6px; border-radius: 6px; background: var(--mc-surface-soft); color: var(--mc-text-secondary); font: 12px var(--mc-font-body); text-align: center;
      }
      .grade-head span:first-child { grid-column: 1 / 4; }
      .grade-rows { display: flex; flex-direction: column; gap: 4px; margin: 0; padding: 0; list-style: none; }
      .grade-row { display: grid; grid-template-columns: 12px 16px 58px 1fr 1fr 22px; gap: 6px; align-items: center; min-height: 26px; padding: 0 6px; }
      .grade-handle { display: inline-flex; color: var(--mc-text-secondary); cursor: grab; }
      .grade-check { width: 14px; height: 14px; margin: 0; accent-color: var(--mc-brand); cursor: pointer; }
      .grade-pill {
        grid-column: 3; height: 24px; padding: 0 9px; border-radius: 3px; color: #fff; font: 600 11px/24px var(--mc-font-body);
        overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
      }
      .grade-pill-base { grid-column: 3 / 6; }
      .grade-field {
        width: 100%; min-width: 0; height: 24px; padding: 0 2px; border: 0; border-bottom: 1px solid var(--mc-border); background: transparent;
        color: var(--mc-text); font: 12px var(--mc-font-body); text-align: right; outline: none;
      }
      .grade-field:focus { border-bottom-color: var(--mc-brand); }
      .grade-field:disabled { border-bottom-color: var(--mc-surface-alt); }
      .grade-edit { width: 22px; height: 22px; }
      .grade-add {
        display: flex; align-items: center; justify-content: center; gap: 6px; width: 100%; height: 26px; margin-top: 8px; border: 0; border-radius: 6px;
        background: var(--mc-accent-surface); color: var(--mc-brand); font: 500 12px var(--mc-font-body); cursor: pointer;
      }
      .grade-add:hover { background: var(--mc-accent-hover); }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadGradeTableComponent {
  protected readonly state = inject(EditorStateService);
  /** Indexes of the sizes whose checkbox is on. */
  protected readonly checked = signal<number[]>([]);
  protected readonly adding = signal(false);
  protected readonly editing = signal<number | null>(null);
  /** Row being dragged by its handle. */
  protected readonly dragFrom = signal<number | null>(null);

  /** The selected point, whose per-size values the X and Y fields show. */
  protected readonly target = computed(() => {
    const selection = this.state.selection();
    const panel = this.state.selectedPanel();
    return selection.kind === 'point' && panel && selection.index < panel.points.length ? { panel, index: selection.index } : null;
  });
  /** Locked panels show their values but cannot be edited. */
  protected readonly canEdit = computed(() => !!this.target() && !this.target()!.panel.locked);

  protected pillColor(sizeIndex: number): string {
    const doc = this.state.doc();
    return sizeIndex === doc.baseSize && !doc.sizeColors[sizeIndex] ? basePillColor : sizeLineColor(doc, sizeIndex);
  }

  protected shown(sizeIndex: number, axis: 'x' | 'y'): string {
    const value = this.displacement(sizeIndex, axis);
    return value === 0 ? '' : formatDecimal(value, 2);
  }

  protected setValue(sizeIndex: number, axis: 'x' | 'y', field: HTMLInputElement): void {
    const target = this.target();
    const typed = field.value.trim() === '' ? 0 : parseDecimal(field.value);
    if (!target || !this.canEdit() || typed === null) {
      field.value = this.shown(sizeIndex, axis);
      return;
    }
    const doc = this.state.doc();
    const current = pointDisplacement(target.panel, target.index, sizeIndex, doc.baseSize);
    const next = axis === 'x' ? { dx: typed, dy: current.dy } : { dx: current.dx, dy: typed };
    this.state.commit(updatePanel(doc, target.panel.id, (p) => withPointSizeOffset(p, target.index, sizeIndex, doc.baseSize, next)));
  }

  protected toggleChecked(sizeIndex: number, on: boolean): void {
    this.checked.update((list) => (on ? [...list.filter((i) => i !== sizeIndex), sizeIndex] : list.filter((i) => i !== sizeIndex)));
  }

  protected dropOn(sizeIndex: number): void {
    const from = this.dragFrom();
    this.dragFrom.set(null);
    if (from === null || from === sizeIndex) return;
    this.state.commit(reorderSizes(this.state.doc(), from, sizeIndex));
    this.checked.set([]);
  }

  private displacement(sizeIndex: number, axis: 'x' | 'y'): number {
    const target = this.target();
    if (!target) return 0;
    const moved = pointDisplacement(target.panel, target.index, sizeIndex, this.state.doc().baseSize);
    return axis === 'x' ? moved.dx : moved.dy;
  }
}
