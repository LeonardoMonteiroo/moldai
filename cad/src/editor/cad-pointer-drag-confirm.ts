// Pointer side of "press, drag aside, double click to confirm" (see tool-drag-confirm.ts): wires a
// tool's two small callbacks to the pointer controller. The preview stays on the table after the
// button is released, until the double click applies it or the tool changes.
import type { Vec } from './pattern-geometry';
import type { PatternDocument } from './pattern-model';
import type { CadSelection } from './editor-state.service';
import type { CadGesturePreview } from './cad-gesture-preview';
import type { CadPointerContext, CadPointerDown, CadPointerDrag, CadToolDownHandler } from './cad-pointer-context';
import { type DragConfirmState, emptyDragConfirm, stepDragConfirm } from './tool-drag-confirm';

/** What a drag proposes: what to draw now, and how to change the document if it is confirmed. */
export interface DragConfirmPlan {
  preview: CadGesturePreview;
  /** Runs on the document as it is at confirmation time; null = nothing to do (panel locked or gone). */
  commit(doc: PatternDocument): { doc: PatternDocument; select?: CadSelection } | null;
}

export interface DragConfirmTool<Anchor> {
  /** The press: select what was hit and say what the drag starts from; null = nothing to drag. */
  begin(ctx: CadPointerContext, down: CadPointerDown): Anchor | null;
  /** The plan for the pointer at `world`, or null when it is not a valid drag yet (inward, too short). */
  plan(ctx: CadPointerContext, anchor: Anchor, world: Vec): DragConfirmPlan | null;
}

interface ToolMemory {
  state: DragConfirmState<DragConfirmPlan>;
  /** The "forget on tool change" callback is registered. */
  watching: boolean;
}

export function dragConfirmHandler<Anchor>(tool: DragConfirmTool<Anchor>): CadToolDownHandler {
  // One memory per controller and per tool: each tool builds its own handler once.
  const memories = new WeakMap<CadPointerContext, ToolMemory>();
  return (ctx, down) => {
    let memory = memories.get(ctx);
    if (!memory) {
      memory = { state: emptyDragConfirm(), watching: false };
      memories.set(ctx, memory);
    }
    const step = stepDragConfirm(memory.state, { kind: 'press', clicks: down.clicks });
    memory.state = step.state;
    if (step.confirm) {
      ctx.showPreview(null);
      const result = step.confirm.commit(ctx.state.doc());
      if (result) {
        ctx.state.commit(result.doc);
        if (result.select) ctx.state.selection.set(result.select);
      }
      return null;
    }
    if (down.clicks >= 2) return null;
    const anchor = tool.begin(ctx, down);
    if (anchor === null) return null;
    return dragOf(ctx, tool, anchor, memory);
  };
}

function dragOf<Anchor>(ctx: CadPointerContext, tool: DragConfirmTool<Anchor>, anchor: Anchor, memory: ToolMemory): CadPointerDrag {
  return {
    move: (world) => {
      const plan = tool.plan(ctx, anchor, world);
      memory.state = stepDragConfirm(memory.state, { kind: 'drag', plan }).state;
      ctx.showPreview(plan ? plan.preview : null);
      if (plan && !memory.watching) {
        memory.watching = true;
        ctx.discardOnToolChange(() => {
          memory.watching = false;
          memory.state = stepDragConfirm(memory.state, { kind: 'toolChange' }).state;
        });
      }
    },
    end: () => undefined,
    cancel: () => undefined,
  };
}
