import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { lineHeight, lineLength, lineWidth, setLineHeight, setLineLength, setLineWidth, updateLine } from './pattern-lines';
import type { SegmentLocks } from './pattern-line-segment';
import { CadNumberFieldComponent } from './cad-number-field.component';
import { cadLineDraftFor } from './cad-line-draft';
import { EditorStateService } from './editor-state.service';

type LineMeasure = 'width' | 'height' | 'length';
type DraftMeasure = keyof SegmentLocks;

interface MeasureRow<K extends string> {
  key: K;
  label: string;
  name: string;
  unit: string;
  decimals: number;
  value: number;
  locked: boolean;
}

const measureLabels = { width: ['L', 'Largura'], height: ['A', 'Altura'], length: ['C', 'Comprimento'], angle: ['P', 'Ângulo'] } as const;

/**
 * L (largura), A (altura) and C (comprimento) of a loose construction line, each with a lock box.
 * While Linha or Marcar Pontos is drawing, the same fields belong to the segment being drawn (plus P,
 * the angle, in Marcar Pontos): typing a value fixes that measure and the pointer only gives the
 * direction. For a selected line a lock keeps that measure while another one is edited.
 */
@Component({
  selector: 'mc-cad-line-properties',
  imports: [CadNumberFieldComponent],
  template: `
    @if (draftRows(); as rows) {
      <p class="line-title">{{ draftTitle() }}</p>
      @for (row of rows; track row.key) {
        <div class="line-row">
          <mc-cad-number-field [label]="row.label" [ariaLabel]="row.name" [value]="row.value" [unit]="row.unit" [decimals]="row.decimals" [min]="0"
            (valueChange)="typeDraft(row.key, $event)" />
          <input type="checkbox" class="line-lock" [attr.aria-label]="'Travar ' + row.name" [title]="'Travar ' + row.name" [checked]="row.locked"
            (change)="toggleDraftLock(row.key, $any($event.target).checked)" />
        </div>
      }
      <p class="line-hint">Digite uma medida para travá-la; o mouse só dá a direção.</p>
    } @else if (lineRows(); as rows) {
      <p class="line-title">Linha</p>
      @for (row of rows; track row.key) {
        <div class="line-row">
          <mc-cad-number-field [label]="row.label" [ariaLabel]="row.name" [value]="row.value" [unit]="row.unit" [decimals]="row.decimals" [min]="0.01"
            [disabled]="isLineFieldDisabled(row.key)" (valueChange)="editLine(row.key, $event)" />
          <input type="checkbox" class="line-lock" [attr.aria-label]="'Travar ' + row.name" [title]="'Travar ' + row.name" [checked]="row.locked"
            (change)="toggleLineLock(row.key, $any($event.target).checked)" />
        </div>
      }
      <label class="line-proportion">
        <input type="checkbox" [checked]="state.display.keepProportion()" (change)="state.display.keepProportion.set($any($event.target).checked)" />
        Manter proporção entre L e A
      </label>
    } @else if (hint(); as text) {
      <p class="line-hint">{{ text }}</p>
    }
  `,
  styles: `
    :host { display: block; min-width: 0; margin-bottom: 3px; padding: 10px; background: var(--mc-surface); }
    :host:empty { display: none; }
    .line-title { margin: 0 0 6px; color: var(--mc-text); font: 600 12px var(--mc-font-body); }
    .line-row { display: flex; align-items: center; gap: 8px; }
    .line-row mc-cad-number-field { flex: 1 1 auto; }
    .line-lock { flex: 0 0 auto; width: 14px; height: 14px; margin: 0; accent-color: var(--mc-brand); cursor: pointer; }
    .line-hint { margin: 8px 0 0; color: var(--mc-text-secondary); font: 11px/1.45 var(--mc-font-body); }
    .line-proportion { display: flex; align-items: center; gap: 6px; margin-top: 8px; color: var(--mc-text); font: 12px var(--mc-font-body); }
    .line-proportion input { margin: 0; accent-color: var(--mc-brand); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadLinePropertiesComponent {
  protected readonly state = inject(EditorStateService);
  private readonly draft = cadLineDraftFor(this.state);
  /** Locks of the selected line (not saved with the molde): a locked measure is kept while another is edited. */
  private readonly lineLocks = signal<Record<LineMeasure, boolean>>({ width: false, height: false, length: false });

  /** The draft's rows while a segment is being drawn with the current tool; null otherwise. */
  protected readonly draftRows = computed<MeasureRow<DraftMeasure>[] | null>(() => {
    const mode = this.draft.mode();
    if (!this.draft.active() || (mode !== 'line' && mode !== 'points') || mode !== this.state.tool()) return null;
    const live = this.draft.measures();
    const locks = this.draft.locks();
    const keys: DraftMeasure[] = mode === 'points' ? ['width', 'height', 'length', 'angle'] : ['width', 'height', 'length'];
    return keys.map((key) => ({
      key,
      label: measureLabels[key][0],
      name: measureLabels[key][1],
      unit: key === 'angle' ? '°' : 'cm',
      decimals: key === 'angle' ? 1 : 2,
      value: locks[key] ?? live?.[key] ?? 0,
      locked: locks[key] !== null,
    }));
  });
  protected readonly draftTitle = computed(() => (this.draft.mode() === 'points' ? 'Marcar Pontos' : 'Linha'));

  protected readonly lineRows = computed<MeasureRow<LineMeasure>[] | null>(() => {
    const line = this.state.selectedLine();
    if (!line) return null;
    const values = { width: lineWidth(line), height: lineHeight(line), length: lineLength(line) };
    const locks = this.lineLocks();
    return (['width', 'height', 'length'] as const).map((key) => ({
      key,
      label: measureLabels[key][0],
      name: measureLabels[key][1],
      unit: 'cm',
      decimals: 2,
      value: values[key],
      locked: locks[key],
    }));
  });

  protected readonly hint = computed(() => {
    const tool = this.state.tool();
    if (tool === 'line') return 'Clique para marcar o primeiro ponto, mova e clique de novo. Enter termina; clicar no primeiro ponto fecha a linha.';
    if (tool === 'points') return 'Clique num ponto existente para usá-lo como referência.';
    return '';
  });

  // ---- The segment being drawn ----

  protected typeDraft(key: DraftMeasure, value: number): void {
    this.draft.setLock(key, key === 'angle' ? ((value % 360) + 360) % 360 : value);
  }

  protected toggleDraftLock(key: DraftMeasure, checked: boolean): void {
    const live = this.draft.measures()?.[key] ?? 0;
    this.draft.setLock(key, checked ? Math.round(live * 100) / 100 : null);
  }

  // ---- The selected line ----

  /** A locked measure cannot be edited, and a locked C blocks L and A (they would change it). */
  protected isLineFieldDisabled(key: LineMeasure): boolean {
    const locks = this.lineLocks();
    return locks[key] || (key !== 'length' && locks.length);
  }

  protected toggleLineLock(key: LineMeasure, checked: boolean): void {
    this.lineLocks.update((locks) => ({ ...locks, [key]: checked }));
  }

  protected editLine(key: LineMeasure, value: number): void {
    const line = this.state.selectedLine();
    if (!line || value <= 0) return;
    const locks = this.lineLocks();
    const keep = this.state.display.keepProportion();
    const next =
      key === 'width'
        ? setLineWidth(line, value, keep && !locks.height)
        : key === 'height'
          ? setLineHeight(line, value, keep && !locks.width)
          : setLineLength(line, value, { width: locks.width, height: locks.height });
    if (next !== line) this.state.commit(updateLine(this.state.doc(), line.id, () => next));
  }
}
