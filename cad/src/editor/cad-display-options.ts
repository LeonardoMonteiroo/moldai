// What the editor shows, toggled from the top bar, the user menu and the Painéis header.
// None of this is saved in the molde; it lasts while the editor is open.
import { signal } from '@angular/core';
import type { PatternPanel } from './pattern-model';
import { toolGroups } from './cad-tools';

export type PanelListMode = 'grid' | 'list';
export type TransformUnit = 'cm' | '%';

export class CadDisplayOptions {
  /** Imã (U): snaps points to the grid and to other points. On by default. */
  readonly snap = signal(true);
  /** Guias (I): alignment guides while dragging. */
  readonly guides = signal(false);
  /** Mostrar Medidas: edge lengths next to every edge of the selected panel. */
  readonly showMeasures = signal(false);
  /** Esconder pontos. */
  readonly hidePoints = signal(false);
  /** Réguas (user menu): cm rulers along the top and left. On by default, as in the original. */
  readonly rulers = signal(true);
  /** Grade de impressão (user menu): shows where the printed sheets split. */
  readonly printGrid = signal(false);
  /** Background grid of the table. Off by default: the original table is plain white. */
  readonly grid = signal(false);
  /** "Rotacionar" of the top bar: an on/off button; on, the sidebar shows the angle field. */
  readonly rotateMode = signal(false);
  /** "Redimensionar" of the top bar: an on/off button; on, the panel shows resize handles. */
  readonly resizeMode = signal(false);
  /** Modo escuro (user menu). */
  readonly darkMode = signal(false);

  /** Painéis header toggles. */
  readonly panelListMode = signal<PanelListMode>('grid');
  readonly showFabricColor = signal(false);
  readonly showAllowanceArea = signal(false);
  /** Hides every size line except the base size. */
  readonly hideGrades = signal(false);

  /** cm | % toggle of the L/A/X/Y fields. */
  readonly transformUnit = signal<TransformUnit>('cm');
  /** Lock between L and A: keeps the proportion when resizing. */
  readonly keepProportion = signal(true);

  /** Toolbox ">>": shows tool names and shortcuts. */
  readonly toolboxExpanded = signal(typeof window !== 'undefined' && window.innerWidth >= 1200);
  /** Section titles of the toolbox that are collapsed. */
  readonly collapsedSections = signal<ReadonlySet<string>>(new Set(toolGroups.filter((group) => group.startsCollapsed).map((group) => group.section)));

  /** Fotografar Painéis na Tela (G): a faded copy of the panels as they were, to compare changes. */
  readonly ghostPanels = signal<PatternPanel[] | null>(null);

  toggleSection(section: string): void {
    this.collapsedSections.update((current) => {
      const next = new Set(current);
      if (next.has(section)) next.delete(section);
      else next.add(section);
      return next;
    });
  }
}
