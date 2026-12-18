// Margem de Costura: what a click does. The first click on a panel only selects it (the sidebar then
// offers "Aplicar costura em todo o painel"); once it is selected, a click on one of its edges
// applies the sidebar's Inicial, Final and Acabamento to that edge.
import type { AllowanceChoice } from './pattern-allowance';
import type { AllowanceFinish } from './pattern-allowance-outline';

/** Where a click landed: on a panel (edge = null inside it, or the edge's index) or on the empty table. */
export interface AllowanceClick {
  panelId: string | null;
  edge: number | null;
}

export type AllowanceSelection =
  | { kind: 'none' }
  | { kind: 'panel'; panelId: string }
  | { kind: 'edge'; panelId: string; edge: number };

export interface AllowanceClickResult {
  select: AllowanceSelection;
  /** The edge to apply the margin to, or null when the click only selects. */
  applyToEdge: number | null;
}

export function nextAllowanceClick(selectedPanelId: string | null, click: AllowanceClick): AllowanceClickResult {
  if (click.panelId === null) return { select: { kind: 'none' }, applyToEdge: null };
  if (click.panelId !== selectedPanelId || click.edge === null) {
    return { select: { kind: 'panel', panelId: click.panelId }, applyToEdge: null };
  }
  return { select: { kind: 'edge', panelId: click.panelId, edge: click.edge }, applyToEdge: click.edge };
}

/** Final left unedited (null) or equal to Inicial means a constant margin. */
export function allowanceChoiceFromSettings(startCm: number, endCm: number | null, finish: AllowanceFinish): AllowanceChoice {
  return { start: startCm, end: endCm === null || endCm === startCm ? null : endCm, finish };
}
