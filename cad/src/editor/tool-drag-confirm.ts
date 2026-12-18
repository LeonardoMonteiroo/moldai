// The "press the line, drag aside, DOUBLE CLICK to confirm" gesture of the original (Bainha, Dobrar,
// Desdobrar, Linhas Paralelas) as a pure step function, so it is testable without a browser. A
// single click or release never applies anything: only a second click on top of a pending drag does,
// and switching tool before that throws the pending drag away.

/** What the drag has proposed so far; `null` when the drag does not make a valid proposal (e.g. inward). */
export interface DragConfirmState<Plan> {
  pending: Plan | null;
}

export type DragConfirmEvent<Plan> =
  /** A press; `clicks` is 2 on the second press of a double click. */
  | { kind: 'press'; clicks: number }
  /** The pointer moved with the button down; `plan` is what the gesture would do now (null = nothing). */
  | { kind: 'drag'; plan: Plan | null }
  | { kind: 'toolChange' };

export interface DragConfirmStep<Plan> {
  state: DragConfirmState<Plan>;
  /** The plan to apply now, set only by a double click over a pending plan. */
  confirm: Plan | null;
}

export const emptyDragConfirm = <Plan>(): DragConfirmState<Plan> => ({ pending: null });

export function stepDragConfirm<Plan>(state: DragConfirmState<Plan>, event: DragConfirmEvent<Plan>): DragConfirmStep<Plan> {
  switch (event.kind) {
    case 'press':
      // The first press of a double click must not drop the pending plan: it only starts a new drag,
      // which replaces the plan once the pointer really moves.
      if (event.clicks >= 2 && state.pending) return { state: { pending: null }, confirm: state.pending };
      return { state, confirm: null };
    case 'drag':
      return { state: { pending: event.plan }, confirm: null };
    case 'toolChange':
      return { state: { pending: null }, confirm: null };
  }
}
