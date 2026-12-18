import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { type PatternPanel } from './pattern-model';
import { movePoint, updatePanel } from './pattern-operations';
import { CadSidebarSectionComponent } from './cad-sidebar-section.component';
import { CadNumberFieldComponent } from './cad-number-field.component';
import { cadSidebarStyles } from './cad-sidebar-styles';
import { EditorStateService } from './editor-state.service';
import { CadCommandsService } from './cad-commands.service';

/**
 * The selected point: its place on the table. Where it goes in each size is edited in the size table
 * of the Gradação tool (cad-grade-table.component.ts).
 */
@Component({
  selector: 'mc-cad-sidebar-point',
  imports: [CadSidebarSectionComponent, CadNumberFieldComponent],
  template: `
    @let p = panel();
    @let point = p.points[index()];
    @if (point) {
      <mc-cad-sidebar-section [title]="'Ponto ' + (index() + 1)">
        <mc-cad-number-field label="X" [value]="point.x + p.position.x" [disabled]="p.locked" (valueChange)="moveTo($event, null)" />
        <mc-cad-number-field label="Y" [value]="point.y + p.position.y" [disabled]="p.locked" (valueChange)="moveTo(null, $event)" />
        <button type="button" class="sb-secondary sb-danger" [disabled]="p.points.length <= 3 || p.locked" (click)="commands.remove()">Remover ponto</button>
      </mc-cad-sidebar-section>
    }
  `,
  styles: [cadSidebarStyles, `:host { display: block; min-width: 0; }`],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadSidebarPointComponent {
  readonly panel = input.required<PatternPanel>();
  readonly index = input.required<number>();
  protected readonly state = inject(EditorStateService);
  protected readonly commands = inject(CadCommandsService);

  protected moveTo(x: number | null, y: number | null): void {
    const panel = this.panel();
    const current = panel.points[this.index()];
    const to = { x: x === null ? current.x : x - panel.position.x, y: y === null ? current.y : y - panel.position.y };
    this.state.commit(updatePanel(this.state.doc(), panel.id, (p) => movePoint(p, this.index(), to)));
  }
}
