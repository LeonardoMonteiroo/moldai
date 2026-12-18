import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { CadIconComponent } from './cad-icon.component';
import { EditorStateService } from './editor-state.service';
import { CadCommandsService } from './cad-commands.service';
import { cadZoomChoices } from './cad-view-math';

/** 90 × 24 zoom list; the current zoom is shown even when it is not one of the choices (wheel zoom). */
@Component({
  selector: 'mc-cad-topbar-zoom',
  imports: [CadIconComponent],
  template: `
    <label class="cad-zoom-box">
      <span class="cad-visually-hidden">Zoom</span>
      <select (change)="choose($any($event.target).value)">
        @if (!inList()) {
          <option [value]="current()" selected hidden>{{ current() }}%</option>
        }
        @for (zoom of choices; track zoom) {
          <option [value]="zoom" [selected]="zoom === current()">{{ zoom }}%</option>
        }
      </select>
      <mc-cad-icon name="chevron-down" [size]="14" />
    </label>
  `,
  styles: `
    :host { display: inline-flex; }
    .cad-zoom-box { position: relative; display: inline-flex; align-items: center; }
    select {
      appearance: none;
      box-sizing: border-box;
      width: 90px;
      height: 24px;
      padding: 0 22px 0 8px;
      border: 0;
      border-radius: 6px;
      background: var(--mc-surface-alt);
      color: var(--mc-text);
      font: 500 12px var(--mc-font-body);
      cursor: pointer;
    }
    select:focus-visible { outline: 2px solid var(--mc-brand); outline-offset: 1px; }
    mc-cad-icon { position: absolute; right: 6px; color: var(--mc-text-secondary); pointer-events: none; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadTopbarZoomComponent {
  private readonly state = inject(EditorStateService);
  private readonly commands = inject(CadCommandsService);
  protected readonly choices = cadZoomChoices;
  protected readonly current = computed(() => this.state.zoomPercent());
  protected readonly inList = computed(() => cadZoomChoices.includes(this.current()));

  protected choose(value: string): void {
    this.commands.setZoom(Number(value));
  }
}
