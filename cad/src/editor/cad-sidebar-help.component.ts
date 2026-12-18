import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toolById } from './cad-tools';
import { CadSidebarIconComponent } from './cad-sidebar-icon.component';
import { EditorStateService } from './editor-state.service';
import { CadCommandsService } from './cad-commands.service';
import { offersReadyBases } from './cad-ready-bases-rule';

const selectShortcuts: [string, string][] = [
  ['Espaço + arrastar', 'Mover a mesa'],
  ['⌘ + roda do mouse', 'Zoom'],
  ['⌘Z / ⌘Y', 'Desfazer / Refazer'],
  ['Setas', 'Mover 1 mm (Shift: 1 cm)'],
  ['Backspace', 'Remover'],
  ['Esc', 'Cancelar'],
];

/** "Precisa de Ajuda?" at the bottom of the sidebar: how to use the active tool. Starts collapsed. */
@Component({
  selector: 'mc-cad-sidebar-help',
  imports: [CadSidebarIconComponent],
  template: `
    <button type="button" class="help-head" [attr.aria-expanded]="open()" aria-controls="cad-sidebar-help-body" (click)="open.set(!open())">
      <span>Precisa de Ajuda?</span>
      <mc-cad-sidebar-icon [name]="open() ? 'chevron-up' : 'chevron-down'" [size]="14" />
    </button>
    @if (open()) {
      <div class="help-body" id="cad-sidebar-help-body">
        <p class="help-text"><strong>Ferramenta {{ tool().label.toLowerCase() }}:</strong> {{ tool().hint }}</p>
        @if (tool().id === 'select') {
          <dl class="help-shortcuts">
            @for (shortcut of shortcuts; track shortcut[0]) {
              <dt>{{ shortcut[0] }}</dt>
              <dd>{{ shortcut[1] }}</dd>
            }
          </dl>
        }
        @if (offerBases()) {
          <p class="help-text help-bases-title"><strong>Bases prontas</strong> (molde vazio)</p>
          <div class="help-bases">
            <button type="button" class="help-base" (click)="commands.addBase('skirt')">Saia reta</button>
            <button type="button" class="help-base" (click)="commands.addBase('bodice')">Corpo básico</button>
          </div>
        }
      </div>
    }
  `,
  styles: `
    :host { display: block; flex: 0 0 auto; min-width: 0; margin-top: 3px; background: var(--mc-surface); }
    .help-head {
      display: flex; align-items: center; justify-content: space-between; width: 100%; height: 40px; padding: 0 13px 0 10px;
      border: 0; background: var(--mc-surface-soft); color: var(--mc-text); font: 600 12px var(--mc-font-body); cursor: pointer;
    }
    .help-head:focus-visible { outline: 2px solid var(--mc-brand); outline-offset: -2px; }
    .help-body { max-height: 40vh; overflow-y: auto; padding: 10px; }
    .help-text { margin: 0; color: var(--mc-text); font: 12px/1.5 var(--mc-font-body); }
    .help-shortcuts { display: grid; grid-template-columns: auto 1fr; gap: 4px 10px; margin: 10px 0 0; font: 11px var(--mc-font-body); }
    .help-shortcuts dt { font-weight: 600; }
    .help-shortcuts dd { margin: 0; color: var(--mc-text-secondary); }
    .help-bases-title { margin-top: 12px; }
    .help-bases { display: flex; gap: 6px; margin-top: 6px; }
    .help-base {
      flex: 1; height: 28px; border: 1px solid var(--mc-border-input); border-radius: 6px; background: var(--mc-surface); color: var(--mc-text);
      font: 600 11px var(--mc-font-body); cursor: pointer;
    }
    .help-base:hover { background: var(--mc-surface-soft); }
    .help-base:focus-visible { outline: 2px solid var(--mc-brand); outline-offset: 1px; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadSidebarHelpComponent {
  private readonly state = inject(EditorStateService);
  protected readonly commands = inject(CadCommandsService);
  /** Ready-made bases are offered only while the molde is completely empty (see cad-ready-bases-rule.ts). */
  protected readonly offerBases = computed(() => offersReadyBases(this.state.doc()));
  protected readonly tool = computed(() => toolById(this.state.tool()));
  protected readonly open = signal(false);
  protected readonly shortcuts = selectShortcuts;
}
