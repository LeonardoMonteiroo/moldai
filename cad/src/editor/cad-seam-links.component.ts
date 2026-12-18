import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { CadNumberFieldComponent } from './cad-number-field.component';
import { CadSidebarSectionComponent } from './cad-sidebar-section.component';
import { cadSidebarStyles } from './cad-sidebar-styles';
import { EditorStateService } from './editor-state.service';
import { seamLinkReport } from './pattern-seam-links';

const decimals = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });

@Component({
  selector: 'mc-cad-seam-links',
  imports: [CadNumberFieldComponent, CadSidebarSectionComponent],
  template: `
    <mc-cad-sidebar-section title="Conferência de costuras">
      @for (entry of reports(); track entry.link.id) {
        <details class="link" [open]="entry.link.id === lastSaved()">
          <summary>
            <span>{{ entry.title }}</span>
            <small [class.bad]="entry.problem" aria-live="polite">{{ entry.status }}</small>
          </summary>
          @if (entry.issue) {
            <p class="sb-error">{{ entry.issue }}</p>
          } @else {
            <p class="sb-hint">Embebimento previsto na manga por trecho, aplicado a todos os tamanhos.</p>
            @for (ease of entry.link.easeMm; track $index) {
              <mc-cad-number-field [label]="intervalLabel($index, entry.link.easeMm.length)" unit="mm" [min]="0"
                [value]="ease" (valueChange)="setEase(entry.link.id, $index, $event)" />
            }
            <p class="sb-hint">Saldo = excesso da manga menos o embebimento previsto. Tolerância de 1% do menor comprimento em cada trecho e no total.</p>
            @for (row of entry.rows; track $index) {
              <details class="size">
                <summary>
                  <span>{{ row.name }}</span>
                  <small [class.bad]="!row.ok">{{ row.ok ? 'Dentro da tolerância' : 'Divergência' }}</small>
                </summary>
                <div class="measurement">
                  <span>Total · cava {{ mm(row.total.armholeMm) }} · manga {{ mm(row.total.sleeveMm) }}</span>
                  <span [class.bad]="!row.total.ok">Excesso {{ mm(row.total.actualMm) }} · saldo {{ mm(row.total.residualMm) }}</span>
                </div>
                @if (row.intervals.length > 1) {
                  @for (interval of row.intervals; track $index) {
                    <div class="measurement">
                      <span>{{ intervalLabel($index, row.intervals.length) }}</span>
                      <span [class.bad]="!interval.ok">Saldo {{ mm(interval.residualMm) }} · limite {{ mm(interval.limitMm) }}</span>
                    </div>
                  }
                }
              </details>
            }
          }
          <button type="button" class="sb-secondary unlink" (click)="remove(entry.link.id)">Remover vínculo</button>
        </details>
      }
    </mc-cad-sidebar-section>
  `,
  styles: [cadSidebarStyles, `
    :host { display: block; min-width: 0; }
    .link + .link { border-top: 1px solid var(--mc-border); margin-top: 6px; padding-top: 6px; }
    summary { padding: 5px 0; cursor: pointer; overflow-wrap: anywhere; font: 600 12px/1.45 var(--mc-font-body); }
    summary small { display: block; margin-inline-start: 14px; font-weight: 400; }
    summary:focus-visible { outline: 2px solid var(--mc-brand); }
    .bad { color: var(--mc-brand); font-weight: 600; }
    .size { padding: 2px 0; }
    .size:first-of-type { margin-top: 6px; }
    .measurement { display: grid; padding: 3px 0 3px 12px; font: 11px/1.4 var(--mc-font-body); }
    .unlink { margin-top: 6px; }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadSeamLinksComponent {
  private readonly state = inject(EditorStateService);
  protected readonly lastSaved = this.state.settings.joinSession.lastSavedLink;
  protected readonly reports = computed(() => {
    const doc = this.state.doc();
    return (doc.seamLinks ?? []).map((link) => {
      const report = seamLinkReport(doc, link);
      const failing = report.rows.filter((row) => !row.ok).length;
      const status = report.issue ? 'Vínculo precisa de revisão'
        : failing ? `Divergência em ${failing} de ${report.rows.length}` : 'Todos os tamanhos dentro da tolerância';
      return { ...report, link, status, problem: !!report.issue || failing > 0 };
    });
  });

  protected mm(value: number): string {
    return `${decimals.format(Math.abs(value) < 0.005 ? 0 : value)} mm`;
  }

  protected intervalLabel(index: number, count: number): string {
    const start = index === 0 ? 'Início' : `Pique ${index}`;
    const end = index === count - 1 ? 'fim' : `pique ${index + 1}`;
    return `${start} a ${end}`;
  }

  protected setEase(id: string, index: number, mm: number): void {
    const doc = this.state.doc();
    const seamLinks = doc.seamLinks?.map((link) => link.id === id
      ? { ...link, easeMm: link.easeMm.map((ease, i) => i === index ? mm : ease) } : link);
    this.state.commit({ ...doc, seamLinks });
  }

  protected remove(id: string): void {
    const doc = this.state.doc();
    this.state.commit({ ...doc, seamLinks: doc.seamLinks?.filter((link) => link.id !== id) });
  }
}
