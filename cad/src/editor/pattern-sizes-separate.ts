// "Separar todos os Tam." / "Separar Tam. Selecionados": a graded panel becomes one independent,
// ungraded panel per size ("<NOME>-PP", "<NOME>-P"...), laid side by side. "Agrupar Gradação" joins them
// back, and "Reposicionar gradação" lays the separated panels out again.
// Points of a separated panel keep the original's local origin, so grouping reads each size's grade
// straight from the difference between local points; where the panels sit on the table does not matter.
import { roundVec } from './pattern-geometry';
import { type PatternDocument, type PatternPanel, newId, panelTableBounds } from './pattern-model';
import { panelInSize } from './pattern-grading';
import { emptyOffsets, roundGrade } from './pattern-grade-offsets';

/** Space left between two separated panels, in cm. */
export const separatedPanelGapCm = 2;

export type GroupResult = { ok: true; doc: PatternDocument; panelId: string } | { ok: false; message: string };

/** `NAME-P` with sizes PP, P: the size it is for and the NAME. The longest size name wins ("-PP" is not "-P"). */
export function parseSeparatedName(sizes: readonly string[], name: string): { prefix: string; sizeIndex: number } | null {
  let found: { prefix: string; sizeIndex: number } | null = null;
  for (let sizeIndex = 0; sizeIndex < sizes.length; sizeIndex++) {
    const suffix = `-${sizes[sizeIndex]}`;
    if (!name.endsWith(suffix) || name.length === suffix.length) continue;
    if (!found || sizes[sizeIndex].length > sizes[found.sizeIndex].length) found = { prefix: name.slice(0, -suffix.length), sizeIndex };
  }
  return found;
}

/** The panel as it looks in size `k`, with no grade at all and named after the size. */
function panelOfSize(doc: PatternDocument, panel: PatternPanel, k: number): PatternPanel {
  const sized = panelInSize(panel, k, doc.baseSize);
  return {
    ...sized,
    id: newId('panel'),
    name: `${panel.name}-${doc.sizes[k]}`,
    grades: panel.points.map(() => null),
    gradeOffsets: emptyOffsets(panel.points.length),
  };
}

/** Moves each panel, in the order given, so they sit side by side from `startX`, tops aligned with the first one's. */
function layOutInRow(panels: PatternPanel[], startX: number): PatternPanel[] {
  let cursor = startX;
  return panels.map((panel) => {
    const box = panelTableBounds(panel);
    const moved = { ...panel, position: roundVec({ x: panel.position.x + cursor - box.minX, y: panel.position.y }) };
    cursor += box.maxX - box.minX + separatedPanelGapCm;
    return moved;
  });
}

/**
 * Turns the panel into one panel per size (all of them, or only `sizeIndexes`). With every size the
 * original is replaced, starting where it was; with some, it stays and the new panels go to its right.
 */
export function separateSizes(doc: PatternDocument, panelId: string, sizeIndexes?: readonly number[]): PatternDocument {
  const original = doc.panels.find((panel) => panel.id === panelId);
  if (!original || doc.sizes.length === 0) return doc;
  const wanted = (sizeIndexes ?? doc.sizes.map((_, k) => k)).filter((k, i, all) => doc.sizes[k] !== undefined && all.indexOf(k) === i).sort((a, b) => a - b);
  if (wanted.length === 0) return doc;
  const everySize = wanted.length === doc.sizes.length;
  const startX = everySize
    ? panelTableBounds(original).minX
    : Math.max(...doc.sizes.map((_, k) => panelTableBounds(panelInSize(original, k, doc.baseSize)).maxX)) + separatedPanelGapCm;
  const separated = layOutInRow(wanted.map((k) => panelOfSize(doc, original, k)), startX);
  if (!everySize) return { ...doc, panels: [...doc.panels, ...separated] };
  return { ...doc, panels: doc.panels.flatMap((panel) => (panel.id === panelId ? separated : [panel])) };
}

/**
 * "Agrupar Gradação": the separated panels (named NAME-<size>) become one panel again. The base-size
 * panel stays as the panel; every other one becomes that size's outline, as the per-size displacement of
 * each point. Refuses, with a message, when the panels are not a set of sizes of one panel.
 */
export function groupSizes(doc: PatternDocument, panelIds: readonly string[]): GroupResult {
  const chosen = doc.panels.filter((panel) => panelIds.includes(panel.id));
  if (chosen.length < 2) return { ok: false, message: 'Selecione os painéis separados (Shift + clique) e dê um duplo clique em um deles.' };
  const parsed = chosen.map((panel) => ({ panel, name: parseSeparatedName(doc.sizes, panel.name) }));
  if (parsed.some((entry) => !entry.name)) return { ok: false, message: 'Os nomes dos painéis precisam terminar com o tamanho, como NOME-P.' };
  const named = parsed as { panel: PatternPanel; name: { prefix: string; sizeIndex: number } }[];
  if (new Set(named.map((entry) => entry.name.prefix)).size > 1) return { ok: false, message: 'Os painéis selecionados não são tamanhos do mesmo painel.' };
  if (new Set(named.map((entry) => entry.name.sizeIndex)).size < named.length) return { ok: false, message: 'Há dois painéis do mesmo tamanho na seleção.' };
  const base = named.find((entry) => entry.name.sizeIndex === doc.baseSize);
  if (!base) return { ok: false, message: `Inclua o painel do tamanho base (${doc.sizes[doc.baseSize]}).` };
  if (named.some((entry) => entry.panel.points.length !== base.panel.points.length)) {
    return { ok: false, message: 'Os painéis precisam ter o mesmo número de pontos para virar uma gradação.' };
  }
  const offsets = base.panel.points.map((basePoint, i) => {
    const row: ({ dx: number; dy: number } | null)[] = [];
    for (const { panel, name } of named) {
      if (name.sizeIndex === doc.baseSize) continue;
      const dx = roundGrade(panel.points[i].x - basePoint.x);
      const dy = roundGrade(panel.points[i].y - basePoint.y);
      row[name.sizeIndex] = dx === 0 && dy === 0 ? null : { dx, dy };
    }
    return Array.from(row, (step) => step ?? null);
  });
  const grouped: PatternPanel = { ...base.panel, grades: base.panel.points.map(() => null), gradeOffsets: offsets };
  const gone = new Set(named.map((entry) => entry.panel.id));
  return {
    ok: true,
    panelId: grouped.id,
    doc: { ...doc, panels: doc.panels.flatMap((panel) => (panel.id === grouped.id ? [grouped] : gone.has(panel.id) ? [] : [panel])) },
  };
}

/**
 * "Reposicionar gradação": lays the separated panels of the same NAME (the group of `panelId`, or every
 * group) out again side by side in size order, tops aligned, starting at their left-most edge.
 */
export function repositionSeparated(doc: PatternDocument, panelId?: string): PatternDocument {
  const groups = new Map<string, { panel: PatternPanel; sizeIndex: number }[]>();
  for (const panel of doc.panels) {
    const name = parseSeparatedName(doc.sizes, panel.name);
    if (name) groups.set(name.prefix, [...(groups.get(name.prefix) ?? []), { panel, sizeIndex: name.sizeIndex }]);
  }
  const moved = new Map<string, PatternPanel>();
  for (const members of groups.values()) {
    if (members.length < 2 || (panelId && !members.some((m) => m.panel.id === panelId))) continue;
    const ordered = members.sort((a, b) => a.sizeIndex - b.sizeIndex).map((m) => m.panel);
    const boxes = ordered.map(panelTableBounds);
    const top = Math.min(...boxes.map((box) => box.minY));
    const aligned = ordered.map((panel, i) => ({ ...panel, position: roundVec({ x: panel.position.x, y: panel.position.y + top - boxes[i].minY }) }));
    layOutInRow(aligned, Math.min(...boxes.map((box) => box.minX))).forEach((panel) => moved.set(panel.id, panel));
  }
  return moved.size === 0 ? doc : { ...doc, panels: doc.panels.map((panel) => moved.get(panel.id) ?? panel) };
}

/** Ids of the separated panels that share the name of `panelId` (NAME-PP, NAME-P...), itself included; empty when it is not one of them. */
export function separatedSetIds(doc: PatternDocument, panelId: string | null): string[] {
  const panel = doc.panels.find((p) => p.id === panelId);
  const name = panel ? parseSeparatedName(doc.sizes, panel.name) : null;
  if (!name) return [];
  const set = doc.panels.filter((p) => parseSeparatedName(doc.sizes, p.name)?.prefix === name.prefix).map((p) => p.id);
  return set.length >= 2 ? set : [];
}
