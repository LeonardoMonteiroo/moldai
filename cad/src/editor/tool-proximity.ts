// Conferência por Aproximação: compares two edges that will be sewn together (e.g. cava and manga).
import { formatCm } from './pattern-geometry';
import { type PatternPanel, edgeLength } from './pattern-model';

export interface MeasuredEdge {
  name: string;
  lengthCm: number;
}

/** Names an edge by its panel; edges of one panel are told apart by their number. */
export function measuredEdge(panel: PatternPanel, edge: number, withEdgeNumber: boolean): MeasuredEdge {
  const name = withEdgeNumber ? `${panel.name} (linha ${edge + 1})` : panel.name;
  return { name, lengthCm: edgeLength(panel, edge) };
}

/** "Cava 24,3 cm · Manga 25,1 cm · diferença 0,8 cm" */
export function proximityLabel(first: MeasuredEdge, second: MeasuredEdge): string {
  const difference = Math.abs(first.lengthCm - second.lengthCm);
  return `${first.name} ${formatCm(first.lengthCm)} · ${second.name} ${formatCm(second.lengthCm)} · diferença ${formatCm(difference)}`;
}

/** "Cava 24,3 cm" */
export function edgeLengthLabel(edge: MeasuredEdge): string {
  return `${edge.name} ${formatCm(edge.lengthCm)}`;
}
