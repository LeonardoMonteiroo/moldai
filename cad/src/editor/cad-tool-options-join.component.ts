import { ChangeDetectionStrategy, Component, OnDestroy, computed, inject } from '@angular/core';
import { cadSidebarStyles } from './cad-sidebar-styles';
import { formatMeasure } from '../format-measure';
import { EditorStateService } from './editor-state.service';
import { type JoinAlignment, joinReport, resolveCompleteJoin, resolveSeam, seamDirection, seamLengthCm } from './tool-join-seam';
import { seamLinkDraft } from './pattern-seam-links';

const alignmentChoices: { value: JoinAlignment; label: string }[] = [
  { value: 'start', label: 'Início' },
  { value: 'center', label: 'Centro' },
  { value: 'end', label: 'Fim' },
];

const decimals = (value: number) => value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/**
 * Options of Unir Painéis: the two seams, the gap per size against the 1% limit, the alignment and the
 * "Unir" button. Enter confirms and Escape cancels, as in the original editor.
 */
@Component({
  selector: 'mc-cad-tool-options-join',
  template: `
    <label class="link-mode">
      <input type="checkbox" [checked]="session.linking()" (change)="session.setLinking($any($event.target).checked)" />
      Vincular cava e manga
    </label>
    @if (session.linking()) {
      <p class="sb-hint">Clique no início e no fim da cava. Depois selecione os pontos correspondentes na manga, na mesma ordem de montagem.</p>
    }
    @if (firstLine(); as line) {
      <div class="sb-row"><span class="sb-label">{{ session.linking() ? 'Cava' : 'Painel 1' }}</span><span class="value">{{ line }}</span></div>
    } @else if (!session.linking()) {
      <p class="sb-hint">Clique no ponto inicial e no final da costura do primeiro painel.</p>
    }
    @if (firstLine()) {
      @if (secondLine(); as line) {
        <div class="sb-row"><span class="sb-label">{{ session.linking() ? 'Manga' : 'Painel 2' }}</span><span class="value">{{ line }}</span></div>
      } @else if (!session.linking() && !secondStarted()) {
        <p class="sb-hint">Agora clique no ponto inicial da costura do segundo painel.</p>
      } @else if (!session.linking()) {
        <p class="sb-hint">Clique no ponto final da costura do segundo painel.</p>
      }
    }
    @if (linkDraft(); as draft) {
      <div class="paths">
        <button type="button" class="sb-secondary" (click)="session.togglePath('armhole')">Outro arco da cava</button>
        <button type="button" class="sb-secondary" (click)="session.togglePath('sleeve')">Outro arco da manga</button>
      </div>
      @if (draft.issue) {
        <p class="sb-error" role="status">{{ draft.issue }}</p>
      } @else if (draft.armholeMarks.length) {
        <p class="sb-hint">Piques numerados na mesa. Confirme os pares e salve para informar o embebimento por trecho.</p>
      } @else {
        <p class="sb-hint">Sem piques internos. A conferência usará os extremos do trecho.</p>
      }
      <button type="button" class="sb-primary" [disabled]="!!draft.issue" (click)="session.saveLink()">Salvar vínculo</button>
    }
    @if (report(); as current) {
      <div class="sb-row"><span class="sb-label">Afastamento por tamanho</span></div>
      @for (row of current.rows; track row.size) {
        <div class="sb-row sizes">
          <span class="sb-label">{{ row.size }}</span>
          <span class="value" [class.bad]="!row.withinLimit">{{ mm(row.gapMm) }}</span>
        </div>
      }
      <div class="sb-row">
        <span class="sb-label">Limite (1%)</span>
        <span class="value">{{ mm(limitMm()) }}</span>
      </div>
      <div class="sb-row">
        <label class="sb-label" for="join-alignment">Alinhamento</label>
        <select id="join-alignment" class="sb-select" (change)="setAlignment($any($event.target).value)">
          @for (choice of alignments; track choice.value) {
            <option [value]="choice.value" [selected]="choice.value === session.alignment()">{{ choice.label }}</option>
          }
        </select>
      </div>
      @if (current.mirrored) {
        <p class="sb-hint">Segundo painel espelhado.</p>
      }
      <button type="button" class="sb-primary" [disabled]="!current.canJoin" (click)="session.confirm()">Unir</button>
      @if (current.message; as message) {
        <p class="sb-error" role="status">{{ message }}</p>
      }
    }
  `,
  styles: [
    cadSidebarStyles,
    `
      :host { display: block; min-width: 0; }
      .value { flex: 0 0 auto; max-width: 70%; color: var(--mc-brand); font: 12px var(--mc-font-body); font-variant-numeric: tabular-nums; overflow-wrap: anywhere; text-align: right; }
      .value.bad { color: #B3261E; }
      .sizes { min-height: 22px; }
      .link-mode { display: flex; align-items: center; gap: 6px; margin-bottom: 8px; font: 12px var(--mc-font-body); }
      .paths { display: grid; gap: 4px; }
    `,
  ],
  host: { '(document:keydown)': 'onKeyDown($event)' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadToolOptionsJoinComponent implements OnDestroy {
  private readonly state = inject(EditorStateService);
  protected readonly session = this.state.settings.joinSession;
  protected readonly alignments = alignmentChoices;
  protected readonly mm = (value: number) => `${decimals(value)} mm`;

  /** "FRENTE · 49,62 cm" once the first seam is complete. */
  protected readonly firstLine = computed(() => {
    const seam = resolveSeam(this.state.doc(), this.session.plan().first);
    return seam ? this.seamLabel(seam, 'armhole') : null;
  });
  protected readonly secondStarted = computed(() => !!this.session.plan().second);
  protected readonly secondLine = computed(() => {
    const seam = resolveSeam(this.state.doc(), this.session.plan().second);
    return seam ? this.seamLabel(seam, 'sleeve') : null;
  });
  protected readonly linkDraft = computed(() => {
    if (!this.session.linking()) return null;
    const traversals = this.session.linkTraversals(this.state.doc());
    return traversals ? seamLinkDraft(traversals.armhole, traversals.sleeve) : null;
  });
  protected readonly report = computed(() => {
    if (this.session.linking()) return null;
    const doc = this.state.doc();
    const join = resolveCompleteJoin(doc, this.session.plan());
    return join ? joinReport(doc, join) : null;
  });
  /** The limit of the first size that fails, or of the base size when every size fits. */
  protected readonly limitMm = computed(() => {
    const report = this.report();
    if (!report) return 0;
    return (report.rows.find((row) => !row.withinLimit) ?? report.rows[Math.max(0, this.state.doc().baseSize)] ?? report.rows[0]).limitMm;
  });

  protected setAlignment(value: JoinAlignment): void {
    this.session.setAlignment(value);
  }

  private seamLabel(seam: NonNullable<ReturnType<typeof resolveSeam>>, side: 'armhole' | 'sleeve'): string {
    const traversals = this.session.linking() ? this.session.linkTraversals(this.state.doc()) : null;
    const direction = traversals?.[side].direction ?? seamDirection(seam.panel, seam.start, seam.end);
    return `${seam.panel.name} · ${formatMeasure(seamLengthCm(seam, direction))} cm`;
  }

  protected onKeyDown(event: KeyboardEvent): void {
    const target = event.target as HTMLElement | null;
    if (target && (/^(INPUT|TEXTAREA|BUTTON)$/.test(target.tagName) || target.isContentEditable)) return;
    if (event.key === 'Enter' && this.report()?.canJoin) {
      event.preventDefault();
      this.session.confirm();
    } else if (event.key === 'Escape') {
      this.session.cancel();
    }
  }

  ngOnDestroy(): void {
    this.session.cancel();
    this.session.setLinking(false);
  }
}
