// "Travar": a locked panel is drawn reddish, cannot be moved and cannot be clicked on the table (the
// click falls through to the empty table, so no inspector opens). It is unlocked from the Painéis list
// or from the top bar, where it stays selected and the button reads "Destravar".
// Plain functions, no Angular.
import type { CadSelection } from './editor-state.service';
import type { PatternDocument, PatternPanel } from './pattern-model';
import { updatePanel } from './pattern-operations';

/** False for a locked panel: the canvas then leaves it out of hit-testing (pointer-events none). */
export function panelIsClickable(panel: Pick<PatternPanel, 'locked'>): boolean {
  return !panel.locked;
}

/**
 * The top bar button: locks the selected panel or unlocks it when it is already locked. The panel stays
 * selected either way, as in the original, so right after "Travar" the same button reads "Destravar".
 * (A locked panel is still reachable from the Painéis list, which selects it.)
 */
export function toggleLockOfSelection(
  doc: PatternDocument,
  selection: CadSelection,
  panel: PatternPanel | null,
): { doc: PatternDocument; selection: CadSelection } | null {
  if (!panel) return null;
  return { doc: updatePanel(doc, panel.id, (p) => ({ ...p, locked: !p.locked })), selection };
}

export interface LockButtonState {
  label: 'Travar' | 'Destravar';
  enabled: boolean;
  /** What a press does; 'none' with nothing selected. */
  action: 'lock' | 'unlock' | 'none';
}

/** Label (also the tooltip), enabled state and action of the top bar lock button. */
export function lockButtonState(selected: Pick<PatternPanel, 'locked'> | null): LockButtonState {
  if (!selected) return { label: 'Travar', enabled: false, action: 'none' };
  return selected.locked ? { label: 'Destravar', enabled: true, action: 'unlock' } : { label: 'Travar', enabled: true, action: 'lock' };
}

/** Tooltip and label of the top bar lock button. */
export function lockButtonLabel(selected: Pick<PatternPanel, 'locked'> | null): string {
  return lockButtonState(selected).label;
}
