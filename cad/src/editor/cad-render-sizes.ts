// The other sizes of a graded panel, each as its own continuous line in its size colour.
// The base size is not listed: the canvas draws it as the panel itself (grey, blue on hover).
// Like the original, a size line is the panel outline (sewing line) in that size; the dashed seam
// allowance is drawn only around the base size.
import { type PatternDocument, type PatternPanel } from './pattern-model';
import { isGraded, panelInSize, sizeLineColor } from './pattern-grading';
import { sewingPath } from './cad-render';

export interface SizeOutlineMark {
  sizeIndex: number;
  sizeName: string;
  color: string;
  /** Outline (sewing line) of the panel in this size, table coordinates. */
  path: string;
}

/**
 * Every non-base size's outline, smallest size first. Empty when the panel is not graded,
 * when its grade icon in the Painéis list is off (gradingHidden), or when "Esconder gradação" is on.
 */
export function panelSizeOutlines(
  panel: PatternPanel,
  doc: Pick<PatternDocument, 'sizes' | 'baseSize'>,
  hideGrades: boolean,
): SizeOutlineMark[] {
  if (hideGrades || panel.gradingHidden || !isGraded(panel)) return [];
  const marks: SizeOutlineMark[] = [];
  doc.sizes.forEach((sizeName, sizeIndex) => {
    if (sizeIndex === doc.baseSize) return;
    const sized = panelInSize(panel, sizeIndex, doc.baseSize);
    marks.push({ sizeIndex, sizeName, color: sizeLineColor(doc, sizeIndex), path: sewingPath(sized) });
  });
  return marks;
}
