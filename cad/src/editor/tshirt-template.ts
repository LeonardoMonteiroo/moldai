// A basic T-shirt (Frente, Costas, Manga) for the welcome kit, drawn from our own round numbers
// for a size M: men's (chest 104 cm, length 72 cm) and women's (chest 90 cm, length 60 cm). It is a
// teaching base, not a fitted block. The body and sleeve builders are reused by the hoodie, parka and blazer.
import { type Vec } from './pattern-geometry';
import { autoGrade } from './pattern-grading';
import { type PatternDocument, type PatternPanel, createPanel } from './pattern-model';
import { setAllowance } from './pattern-operations';
import { exampleDocumentOf, gradePpToGg } from './examples/example-grids';

/** How much a graded panel grows per size step, in cm. */
export interface GradePerSize {
  horizontal: number;
  vertical: number;
}

// Each size: 4 cm more around the chest (2 cm on one piece) and 1.5 cm longer.
const tshirtBodyGrade: GradePerSize = { horizontal: 2, vertical: 1.5 };
const tshirtSleeveGrade: GradePerSize = { horizontal: 1.5, vertical: 0.5 };

/** Measurements of the T-shirt base, in cm. */
export interface TshirtMeasurements {
  /** Half of the chest width of the finished garment (front or back). */
  halfChest: number;
  length: number;
  /** Half of the neck opening, measured on the shoulder line. */
  halfNeck: number;
  frontNeckDepth: number;
  backNeckDepth: number;
  shoulderDrop: number;
  shoulderLength: number;
  /** From the shoulder-neck point down to the underarm. */
  armholeDepth: number;
  sleeveCapWidth: number;
  sleeveCapHeight: number;
  sleeveLength: number;
  sleeveHemWidth: number;
}

export const tshirtSizeM: TshirtMeasurements = {
  halfChest: 26,
  length: 72,
  halfNeck: 8.5,
  frontNeckDepth: 9,
  backNeckDepth: 2.5,
  shoulderDrop: 4.5,
  shoulderLength: 14.5,
  armholeDepth: 24,
  sleeveCapWidth: 42,
  sleeveCapHeight: 13,
  sleeveLength: 22,
  sleeveHemWidth: 36,
};

/** Women's T-shirt, size M: narrower body, shorter shoulder and sleeve. */
export const tshirtFemaleSizeM: TshirtMeasurements = {
  halfChest: 22.5,
  length: 60,
  halfNeck: 7.5,
  frontNeckDepth: 8,
  backNeckDepth: 2,
  shoulderDrop: 4,
  shoulderLength: 12.5,
  armholeDepth: 21,
  sleeveCapWidth: 36,
  sleeveCapHeight: 12,
  sleeveLength: 20,
  sleeveHemWidth: 32,
};

const seamCm = 1;
const hemCm = 2.5;

/** Front or back body: a full piece (not on the fold), neckline and armholes curved. */
function tshirtBody(name: string, m: TshirtMeasurements, neckDepth: number, position: Vec, grade: GradePerSize | null): PatternPanel {
  const width = m.halfChest * 2;
  const center = m.halfChest;
  const shoulderX = Math.max(center - m.halfNeck - Math.sqrt(m.shoulderLength ** 2 - m.shoulderDrop ** 2), 1);
  const points: Vec[] = [
    { x: 0, y: m.length }, // left hem
    { x: 0, y: m.armholeDepth }, // left underarm
    { x: shoulderX, y: m.shoulderDrop }, // left shoulder point
    { x: center - m.halfNeck, y: 0 }, // left neck point
    { x: center + m.halfNeck, y: 0 }, // right neck point
    { x: width - shoulderX, y: m.shoulderDrop }, // right shoulder point
    { x: width, y: m.armholeDepth }, // right underarm
    { x: width, y: m.length }, // right hem
  ];
  const curves: (Vec | null)[] = [
    null,
    { x: shoulderX + 1.5, y: m.armholeDepth - 5 }, // left armhole
    null,
    { x: center, y: neckDepth * 2 }, // neckline (a quadratic dips half its control depth)
    null,
    { x: width - shoulderX - 1.5, y: m.armholeDepth - 5 }, // right armhole
    null,
    null,
  ];
  let panel = createPanel(name, points, position, curves);
  panel = setAllowance(panel, seamCm);
  panel = setAllowance(panel, hemCm, 7);
  panel = { ...panel, grainAngle: 270, notches: [{ edge: 1, t: 0.45 }, { edge: 5, t: 0.55 }] };
  return grade ? autoGrade(panel, grade.horizontal, grade.vertical) : panel;
}

/** `grade` null leaves the piece ungraded (a molde "Sem grade"). */
export function tshirtFront(m: TshirtMeasurements, position: Vec, grade: GradePerSize | null = tshirtBodyGrade): PatternPanel {
  return tshirtBody('FRENTE', m, m.frontNeckDepth, position, grade);
}

export function tshirtBack(m: TshirtMeasurements, position: Vec, grade: GradePerSize | null = tshirtBodyGrade): PatternPanel {
  return tshirtBody('COSTAS', m, m.backNeckDepth, position, grade);
}

/** Sleeve, cut as a mirrored pair. */
export function tshirtSleeve(m: TshirtMeasurements, position: Vec, grade: GradePerSize | null = tshirtSleeveGrade): PatternPanel {
  const w = m.sleeveCapWidth;
  const inset = (w - m.sleeveHemWidth) / 2;
  const points: Vec[] = [
    { x: 0, y: m.sleeveCapHeight }, // left underarm
    { x: w / 2, y: 0 }, // top of the cap
    { x: w, y: m.sleeveCapHeight }, // right underarm
    { x: w - inset, y: m.sleeveCapHeight + m.sleeveLength }, // right hem
    { x: inset, y: m.sleeveCapHeight + m.sleeveLength }, // left hem
  ];
  const curves: (Vec | null)[] = [
    { x: w * 0.2, y: 1 },
    { x: w * 0.8, y: 1 },
    null,
    null,
    null,
  ];
  let panel = createPanel('MANGA', points, position, curves);
  panel = setAllowance(panel, seamCm);
  panel = setAllowance(panel, hemCm, 3);
  panel = { ...panel, allowMirror: true, grainAngle: 270, notches: [{ edge: 0, t: 0.5 }, { edge: 1, t: 0.5 }] };
  return grade ? autoGrade(panel, grade.horizontal, grade.vertical) : panel;
}

/** Front, back and sleeve, graded, at the table origin. */
export function tshirtPanels(m: TshirtMeasurements = tshirtSizeM): PatternPanel[] {
  const origin = { x: 0, y: 0 };
  return [tshirtFront(m, origin), tshirtBack(m, origin), tshirtSleeve(m, origin)];
}

/** The T-shirt example of the welcome kit: graded in PP, P, M, G and GG, drawn in M. */
export function tshirtDocument(m: TshirtMeasurements = tshirtSizeM): PatternDocument {
  return exampleDocumentOf(gradePpToGg, tshirtPanels(m));
}
