// A copy of a panel's sewing line (the "base", without seam allowances), placed to its right so both
// stay visible. Used by Linhas Paralelas; Gerar Painel itself is in tool-generate-from-lines.ts.
import { roundVec } from './pattern-geometry';
import { type PatternPanel, cuttingOutline, newId, sewingOutline } from './pattern-model';

/** Space left between the original's cutting line and the new panel, in cm. */
const generatedPanelGapCm = 5;

export function basePanelCopy(panel: PatternPanel): PatternPanel {
  const cutRight = Math.max(...cuttingOutline(panel).map((p) => p.x));
  const sewLeft = Math.min(...sewingOutline(panel).points.map((p) => p.x));
  return {
    ...panel,
    id: newId('panel'),
    name: `${panel.name} - base`,
    allowances: panel.points.map(() => 0),
    allowanceEnd: panel.points.map(() => null),
    hidden: false,
    locked: false,
    position: roundVec({ x: panel.position.x + cutRight - sewLeft + generatedPanelGapCm, y: panel.position.y }),
  };
}
