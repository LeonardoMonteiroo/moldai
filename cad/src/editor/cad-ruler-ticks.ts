// Tick marks of the cm rulers along the top and left of the cutting table.
// Plain functions, no Angular, so they can be tested on their own.

export type RulerTickSize = 'major' | 'half' | 'minor';

export interface RulerTick {
  /** Screen position along the ruler, in pixels from the ruler's start. */
  px: number;
  size: RulerTickSize;
  /** Only on major ticks: the centimetre value, e.g. "120" or "-10". */
  label?: string;
}

export interface RulerTicksInput {
  /** Screen pixels per centimetre. */
  scale: number;
  /** Where 0 cm sits on screen, in pixels from the ruler's start (view.x or view.y). */
  offsetPx: number;
  /** Visible length of the ruler in pixels. */
  lengthPx: number;
}

/** Labels need this much room so "-1000" next to "-990" never overlaps. */
export const minLabelGapPx = 50;
/** Ticks closer than this become a grey smear, so they are left out. */
export const minTickGapPx = 4;

const niceSteps = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000];

/** The smallest round step (1, 2, 5 × 10ⁿ cm) whose labels stay at least `minLabelGapPx` apart. */
export function rulerLabelStepCm(scale: number): number {
  if (!(scale > 0)) return niceSteps[niceSteps.length - 1];
  return niceSteps.find((step) => step * scale >= minLabelGapPx) ?? niceSteps[niceSteps.length - 1];
}

/** Unlabelled ticks between labels: tenths of the step if they fit, else fifths or halves, else none. */
export function rulerMinorStepCm(labelStep: number, scale: number): number | null {
  for (const parts of [10, 5, 2]) {
    if ((labelStep / parts) * scale >= minTickGapPx) return labelStep / parts;
  }
  return null;
}

/** Writes a cm value without float noise ("0.30000000000000004" becomes "0.3"). */
export function formatRulerLabel(cm: number): string {
  const rounded = Math.round(cm * 10) / 10;
  return String(Object.is(rounded, -0) ? 0 : rounded);
}

export function rulerTicks({ scale, offsetPx, lengthPx }: RulerTicksInput): RulerTick[] {
  if (!(scale > 0) || !(lengthPx > 0)) return [];
  const labelStep = rulerLabelStepCm(scale);
  const step = rulerMinorStepCm(labelStep, scale) ?? labelStep;
  const perLabel = Math.round(labelStep / step);
  const first = Math.ceil(-offsetPx / scale / step);
  const last = Math.floor((lengthPx - offsetPx) / scale / step);
  const ticks: RulerTick[] = [];
  for (let i = first; i <= last; i++) {
    const cm = i * step;
    const px = offsetPx + cm * scale;
    // Integer index arithmetic decides the kind, so float error never turns a label into a minor tick.
    const within = ((i % perLabel) + perLabel) % perLabel;
    if (within === 0) ticks.push({ px, size: 'major', label: formatRulerLabel(cm) });
    else ticks.push({ px, size: perLabel % 2 === 0 && within === perLabel / 2 ? 'half' : 'minor' });
  }
  return ticks;
}
