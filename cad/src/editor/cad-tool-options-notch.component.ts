import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import type { NotchInnerIcon, NotchOutlineIcon } from './pattern-model';
import { notchStyleFromSettings, reapplyNotchStyle } from './tool-notch';
import { CadNumberFieldComponent } from './cad-number-field.component';
import { cadSidebarStyles } from './cad-sidebar-styles';
import { EditorStateService } from './editor-state.service';

const outlineChoices: { value: NotchOutlineIcon; label: string }[] = [
  { value: 'dash', label: 'Traço' },
  { value: 't', label: 'T' },
  { value: 'continuous', label: 'Pique contínuo' },
  { value: 'fused', label: 'Pique fundido' },
  { value: 'triple', label: 'Pique triplo' },
  { value: 'arrow', label: 'Seta' },
  { value: 'text', label: 'Texto' },
  { value: 'size', label: 'Tamanho' },
  { value: 'u', label: 'Pique U' },
];

// "Nenhum" is ours: the original lists only Cruz, Ponto and Texto (Cruz is its default, and ours), but
// it stays selectable for a notch without an inner mark.
const innerChoices: { value: NotchInnerIcon | 'none'; label: string }[] = [
  { value: 'cross', label: 'Cruz' },
  { value: 'dot', label: 'Ponto' },
  { value: 'text', label: 'Texto' },
  { value: 'none', label: 'Nenhum' },
];

/** Options of Marcar Pique: the two icons with their sizes, and "Reaplicar em todos os piques". */
@Component({
  selector: 'mc-cad-tool-options-notch',
  imports: [CadNumberFieldComponent],
  template: `
    @let settings = state.settings;
    <div class="sb-row">
      <label class="sb-label" for="notch-outline-icon">Ícone Contorno</label>
      <select id="notch-outline-icon" class="sb-select" (change)="settings.notchIcon.set($any($event.target).value)">
        @for (choice of outlines; track choice.value) {
          <option [value]="choice.value" [selected]="choice.value === settings.notchIcon()">{{ choice.label }}</option>
        }
      </select>
    </div>
    <mc-cad-number-field label="Altura" unit="mm" [decimals]="1" [value]="settings.notchHeightMm()" [min]="1" [max]="30" [step]="0.5" [stepper]="true"
      (valueChange)="settings.notchHeightMm.set($event)" />
    <div class="sb-row">
      <label class="sb-label" for="notch-inner-icon">Ícone Interno</label>
      <select id="notch-inner-icon" class="sb-select" (change)="settings.notchInnerIcon.set($any($event.target).value)">
        @for (choice of inners; track choice.value) {
          <option [value]="choice.value" [selected]="choice.value === settings.notchInnerIcon()">{{ choice.label }}</option>
        }
      </select>
    </div>
    <mc-cad-number-field label="Tamanho" unit="mm" [decimals]="1" [value]="settings.notchInnerSizeMm()" [min]="1" [max]="30" [step]="0.5" [stepper]="true"
      (valueChange)="settings.notchInnerSizeMm.set($event)" />
    <button type="button" class="sb-primary first" (click)="reapply()">Reaplicar em todos os piques</button>
    @if (note(); as text) {
      <p class="sb-note" role="status">{{ text }}</p>
    }
  `,
  styles: [cadSidebarStyles, `:host { display: block; min-width: 0; } .first { margin-top: 10px; }`],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadToolOptionsNotchComponent {
  protected readonly state = inject(EditorStateService);
  protected readonly outlines = outlineChoices;
  protected readonly inners = innerChoices;
  protected readonly note = signal<string | null>(null);

  protected reapply(): void {
    const doc = this.state.doc();
    const next = reapplyNotchStyle(doc, notchStyleFromSettings(this.state.settings));
    this.state.commit(next);
    const count = next.panels.reduce((total, panel) => total + panel.notches.length, 0);
    this.note.set(count ? 'Ícones aplicados a todos os piques.' : 'Ainda não há piques no molde.');
  }
}
