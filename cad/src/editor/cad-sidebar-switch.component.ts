import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/** A labelled on/off switch row ("Permitir Espelhar", "Piques nas dobras"...). */
@Component({
  selector: 'mc-cad-sidebar-switch',
  template: `
    <button type="button" role="switch" class="switch-row" [attr.aria-checked]="checked()" [disabled]="disabled()" (click)="checkedChange.emit(!checked())">
      <span class="switch-label">{{ label() }}</span>
      <span class="switch-track" [class.switch-on]="checked()"><span class="switch-thumb"></span></span>
    </button>
  `,
  styles: `
    :host { display: block; }
    .switch-row {
      display: flex; align-items: center; gap: 8px; width: 100%; min-height: 30px; padding: 0;
      border: 0; background: transparent; color: var(--mc-text); font: 12px var(--mc-font-body); text-align: left; cursor: pointer;
    }
    .switch-row:disabled { color: var(--mc-text-disabled); cursor: default; }
    .switch-row:focus-visible { outline: 2px solid var(--mc-brand); outline-offset: 1px; }
    .switch-label { flex: 1 1 auto; min-width: 0; }
    .switch-track { position: relative; flex: 0 0 auto; width: 32px; height: 18px; border-radius: 9px; background: var(--mc-surface-alt); transition: background 0.15s; }
    .switch-thumb { position: absolute; top: 2px; left: 2px; width: 14px; height: 14px; border-radius: 50%; background: var(--mc-surface); box-shadow: 0 1px 2px rgb(var(--mc-ink-rgb) / 0.25); transition: transform 0.15s; }
    .switch-on { background: var(--mc-brand); }
    .switch-on .switch-thumb { transform: translateX(14px); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadSidebarSwitchComponent {
  readonly label = input.required<string>();
  readonly checked = input.required<boolean>();
  readonly disabled = input(false);
  readonly checkedChange = output<boolean>();
}
