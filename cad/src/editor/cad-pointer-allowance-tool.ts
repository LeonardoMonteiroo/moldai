// Margem de Costura on the table: the first click selects the panel, later clicks on an edge apply
// the sidebar's margin to that edge (see nextAllowanceClick). Each application is one undo step.
import { setEdgeAllowance } from './pattern-allowance';
import { type CadPointerContext, type CadPointerDown, type CadPointerDrag, commitPanelChange, findVisiblePanel } from './cad-pointer-context';
import { nearestEdgeIndex } from './tool-edge-hit';
import { allowanceChoiceFromSettings, nextAllowanceClick } from './tool-allowance';

export function downAllowanceTool(ctx: CadPointerContext, down: CadPointerDown): CadPointerDrag | null {
  const panel = findVisiblePanel(ctx.state.doc(), down.hit.panelId);
  const onEdge = down.hit.kind === 'edge' || down.hit.kind === 'notch';
  const edge = panel && onEdge ? nearestEdgeIndex(panel, down.world) : null;
  const result = nextAllowanceClick(ctx.state.selectedPanel()?.id ?? null, { panelId: panel?.id ?? null, edge });
  ctx.state.selection.set(result.select);
  if (panel && result.applyToEdge !== null) {
    const { settings } = ctx.state;
    const choice = allowanceChoiceFromSettings(settings.allowanceCm(), settings.allowanceEndCm(), settings.allowanceFinish());
    commitPanelChange(ctx, panel, (p) => setEdgeAllowance(p, choice, result.applyToEdge!));
  }
  return null;
}
