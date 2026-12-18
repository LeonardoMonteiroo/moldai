import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { CadSidebarIconComponent } from './cad-sidebar-icon.component';

/**
 * One block of the right sidebar: a grey header with the title, optional header buttons
 * (`<ng-container sectionActions>`), the collapse chevron, and a white body.
 */
@Component({
  selector: 'mc-cad-sidebar-section',
  imports: [CadSidebarIconComponent],
  template: `
    <header class="section-head">
      <h2 class="section-title">{{ title() }}</h2>
      <div class="section-actions"><ng-content select="[sectionActions]" /></div>
      <button type="button" class="section-chevron" [attr.aria-expanded]="open()" [attr.aria-label]="(open() ? 'Recolher ' : 'Expandir ') + title()"
        (click)="open.set(!open())">
        <mc-cad-sidebar-icon [name]="open() ? 'chevron-up' : 'chevron-down'" [size]="14" />
      </button>
    </header>
    <div class="section-body" [class.section-body-flush]="flush()" [class.section-body-hidden]="!open()">
      <ng-content />
    </div>
  `,
  styles: `
    :host { display: block; flex: 0 0 auto; min-width: 0; margin-bottom: 3px; background: var(--mc-surface); }
    .section-head { display: flex; align-items: center; gap: 2px; height: 40px; padding: 0 8px 0 10px; background: var(--mc-surface-soft); }
    .section-title { flex: 1 1 auto; min-width: 0; margin: 0; overflow: hidden; color: var(--mc-text); font: 600 12px var(--mc-font-body); white-space: nowrap; text-overflow: ellipsis; }
    .section-actions { display: flex; align-items: center; gap: 0; }
    .section-chevron {
      display: inline-flex; align-items: center; justify-content: center; width: 22px; height: 22px; padding: 0;
      border: 0; border-radius: 5px; background: transparent; color: var(--mc-text); cursor: pointer;
    }
    .section-chevron:hover { background: var(--mc-accent-surface); color: var(--mc-brand); }
    .section-chevron:focus-visible { outline: 2px solid var(--mc-brand); }
    .section-body { padding: 10px; }
    .section-body-flush { padding: 3px; }
    .section-body-hidden { display: none; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadSidebarSectionComponent {
  readonly title = input.required<string>();
  /** Body without padding (the Painéis cards sit right against the edges). */
  readonly flush = input(false);
  protected readonly open = signal(true);
}
