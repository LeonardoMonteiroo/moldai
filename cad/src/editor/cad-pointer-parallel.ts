// Linhas Paralelas on the table: press a straight line, drag to one side (the parallel shows at
// Distância cm), double click to create it as a new loose line. See cad-pointer-drag-confirm.ts.
import { addLine, createLine } from './pattern-lines';
import { type DragConfirmTool, dragConfirmHandler } from './cad-pointer-drag-confirm';
import { type StraightSegment, findStraightSegmentNear, parallelSegment } from './tool-parallel-line';

/** How close (screen pixels) a press must be to a straight line to pick it. */
const lineToleranceScreenPx = 6;

const parallelTool: DragConfirmTool<StraightSegment> = {
  begin(ctx, down) {
    const source = findStraightSegmentNear(ctx.state.doc(), down.world, lineToleranceScreenPx / ctx.state.view().scale);
    if (!source) ctx.state.selection.set({ kind: 'none' });
    return source;
  },
  plan(ctx, source, world) {
    const distanceCm = ctx.state.settings.parallelDistanceCm();
    const parallel = parallelSegment(source, distanceCm, world);
    if (!parallel) return null;
    return {
      preview: {
        lines: [
          { points: [source.from, source.to], style: 'guide' },
          { points: [parallel.from, parallel.to], style: 'band' },
        ],
        points: [
          { at: parallel.from, style: 'end' },
          { at: parallel.to, style: 'end' },
        ],
        labels: [{ at: parallel.to, text: `${distanceCm.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} cm` }],
      },
      commit: (doc) => {
        const line = createLine([parallel.from, parallel.to]);
        return { doc: addLine(doc, line), select: { kind: 'line', lineId: line.id } };
      },
    };
  },
};

export const downParallelLineTool = dragConfirmHandler(parallelTool);
