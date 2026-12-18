import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import type { AlignDirection } from './cad-tool-settings';
import { alignPickedPoints, canApplyAlign } from './tool-align-points';
import { cadSidebarStyles } from './cad-sidebar-styles';
import { EditorStateService } from './editor-state.service';

const alignChoices: { value: AlignDirection; label: string }[] = [
  { value: 'horizontal', label: 'Horizontal' },
  { value: 'vertical', label: 'Vertical' },
];

/** Options of Alinhar Pontos: the direction and "Aplicar" for the points picked on the table. */
@Component({
  selector: 'mc-cad-tool-options-align',
  template: `
    @let settings = state.settings;
    <div class="sb-row">
      <label class="sb-label" for="align-direction">Sentido</label>
      <select id="align-direction" class="sb-select" (change)="settings.alignDirection.set($any($event.target).value)">
        @for (choice of choices; track choice.value) {
          <option [value]="choice.value" [selected]="choice.value === settings.alignDirection()">{{ choice.label }}</option>
        }
      </select>
    </div>
    <button type="button" class="sb-primary" [disabled]="!canApply()" (click)="apply()">Aplicar</button>
    <p class="sb-hint">{{ hint() }}</p>
  `,
  styles: [cadSidebarStyles, `:host { display: block; min-width: 0; }`],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadToolOptionsAlignComponent {
  protected readonly state = inject(EditorStateService);
  protected readonly choices = alignChoices;
  private readonly applied = signal(false);

  protected readonly canApply = computed(() => canApplyAlign(this.state.settings.alignPicks()));
  protected readonly hint = computed(() => {
    const count = this.state.settings.alignPicks().length;
    if (count === 0) return this.applied() ? 'Pontos alinhados.' : 'Clique em 2 ou mais pontos. O primeiro é a referência.';
    if (count === 1) return 'Clique em mais um ponto. O primeiro é a referência.';
    return `${count} pontos escolhidos. Os outros ficam na linha do primeiro.`;
  });

  protected apply(): void {
    const { alignPicks, alignDirection } = this.state.settings;
    if (!canApplyAlign(alignPicks())) return;
    this.state.commit(alignPickedPoints(this.state.doc(), alignPicks(), alignDirection()));
    alignPicks.set([]);
    this.applied.set(true);
  }
}
