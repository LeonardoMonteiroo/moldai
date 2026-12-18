import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { CadIconComponent } from './cad-icon.component';
import { EditorStateService } from './editor-state.service';
import { cadTopbarTooltipStyles } from './cad-topbar-styles';

const saveStateLooks = {
  saved: { icon: 'check', tip: 'Seu molde está sincronizado.' },
  saving: { icon: 'loader', tip: 'Salvando...' },
  failed: { icon: 'alert', tip: 'Não foi possível salvar' },
} as const;

/** Green check when the molde is saved, a turning grey circle while saving, red when saving failed. */
@Component({
  selector: 'mc-cad-topbar-save-state',
  imports: [CadIconComponent],
  template: `
    <span [class]="'cad-save-icon cad-save-' + state.saveState()" role="status" tabindex="0"
      [attr.data-cad-tip]="look().tip" [attr.aria-label]="look().tip">
      <mc-cad-icon [name]="look().icon" [size]="16" />
    </span>
  `,
  styles: [
    cadTopbarTooltipStyles,
    `
      :host { display: inline-flex; }
      .cad-save-icon { display: inline-flex; align-items: center; justify-content: center; width: 24px; height: 24px; outline: none; }
      .cad-save-saved { color: #00c462; }
      .cad-save-saving { color: var(--mc-text-disabled); }
      .cad-save-saving mc-cad-icon { animation: cad-save-turn 0.9s linear infinite; }
      .cad-save-failed { color: #eb5757; }
      @keyframes cad-save-turn { to { transform: rotate(360deg); } }
      /* The bar's right end: centre the tooltip a little to the left so it stays on screen. */
      .cad-save-icon:hover::after, .cad-save-icon:focus-visible::after { left: auto; right: -40px; transform: none; }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadTopbarSaveStateComponent {
  protected readonly state = inject(EditorStateService);
  protected readonly look = computed(() => saveStateLooks[this.state.saveState()]);
}
