// Unir Painéis (J): click the start and the end control point of the seam on the first panel, then the
// start and the end point on the second one. The second panel is placed against the first by the
// sidebar's "Unir" or Enter (cad-join-session.ts); the pure rules are in tool-join-seam.ts.
import { type CadPointerContext, type CadPointerDown, type CadPointerDrag, findVisiblePanel } from './cad-pointer-context';
import { advanceJoinPlan } from './tool-join-seam';

export function downJoinSeamTool(ctx: CadPointerContext, down: CadPointerDown): CadPointerDrag | null {
  const session = ctx.state.settings.joinSession;
  session.bind(ctx);
  const panel = findVisiblePanel(ctx.state.doc(), down.hit.panelId);
  if (!panel || down.hit.kind !== 'point' || down.hit.index === undefined) return null;
  session.setPlan(advanceJoinPlan(session.plan(), panel.id, down.hit.index));
  return null;
}
