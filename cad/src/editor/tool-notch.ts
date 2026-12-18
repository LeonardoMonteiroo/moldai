// Marcar Pique: a double click on a control point of the outline marks a notch there; a double click
// on a notch changes its icon, or removes it when the icon is already the one chosen in the options.
// "Reaplicar em todos os piques" gives every notch the chosen icons. Plain functions, no Angular.
import { distance } from './pattern-geometry';
import {
  type NotchInnerIcon,
  type NotchOutlineIcon,
  type PatternDocument,
  type PatternNotch,
  type PatternPanel,
  pointOnEdge,
} from './pattern-model';

/** The two icons and their sizes, as chosen in the Marcar Pique options. */
export interface NotchStyle {
  icon: NotchOutlineIcon;
  heightMm: number;
  /** null = no mark inside the panel. */
  innerIcon: NotchInnerIcon | null;
  innerSizeMm: number;
}

/** 6 mm is the length the notches always had, before there were icons. */
export const defaultNotchHeightMm = 6;
export const defaultNotchInnerSizeMm = 10;
export const defaultNotchIcon: NotchOutlineIcon = 'dash';

/**
 * What a new notch looks like before anything is changed in the options: Traço 6 mm with a Cruz of
 * 10 mm inside, as in the original. ("Nenhum" stays a choice for the inner icon, just not the default.)
 */
export const defaultNotchStyle: NotchStyle = {
  icon: defaultNotchIcon,
  heightMm: defaultNotchHeightMm,
  innerIcon: 'cross',
  innerSizeMm: defaultNotchInnerSizeMm,
};

/** A notch closer than this to a point (cm) counts as being on it. */
const onPointCm = 0.05;

/** The Marcar Pique options as plain getters (the settings signals satisfy this). */
export interface NotchStyleSettings {
  notchIcon(): NotchOutlineIcon;
  notchHeightMm(): number;
  notchInnerIcon(): NotchInnerIcon | 'none';
  notchInnerSizeMm(): number;
}

export function notchStyleFromSettings(settings: NotchStyleSettings): NotchStyle {
  const inner = settings.notchInnerIcon();
  return {
    icon: settings.notchIcon(),
    heightMm: settings.notchHeightMm(),
    innerIcon: inner === 'none' ? null : inner,
    innerSizeMm: settings.notchInnerSizeMm(),
  };
}

/** What an older notch (saved without icons) looks like. */
export function notchStyleOf(notch: PatternNotch): NotchStyle {
  return {
    icon: notch.icon ?? defaultNotchIcon,
    heightMm: notch.heightMm ?? defaultNotchHeightMm,
    innerIcon: notch.innerIcon ?? null,
    innerSizeMm: notch.innerSizeMm ?? defaultNotchInnerSizeMm,
  };
}

/**
 * The notch of point `pointIndex`. A notch belongs to an edge, so by decision it sits on the edge that
 * ENDS at the point (t = 1); the notch of an edge that starts there (t = 0) is the same place.
 */
export function notchPlacementForPoint(panel: PatternPanel, pointIndex: number): { edge: number; t: number } {
  const n = panel.points.length;
  return { edge: (pointIndex - 1 + n) % n, t: 1 };
}

/** Indexes (in panel.notches) of the notches sitting on point `pointIndex`, whichever edge holds them. */
export function notchesAtPoint(panel: PatternPanel, pointIndex: number): number[] {
  const point = panel.points[pointIndex];
  if (!point) return [];
  const found: number[] = [];
  panel.notches.forEach((notch, index) => {
    if (notch.edge < panel.points.length && distance(pointOnEdge(panel, notch.edge, notch.t), point) < onPointCm) found.push(index);
  });
  return found;
}

/** Writes the style onto a notch (innerIcon is left out when there is none). */
export function withNotchStyle(notch: PatternNotch, style: NotchStyle): PatternNotch {
  const { innerIcon: _oldInnerIcon, ...placement } = notch;
  const base: PatternNotch = { ...placement, icon: style.icon, heightMm: style.heightMm, innerSizeMm: style.innerSizeMm };
  return style.innerIcon ? { ...base, innerIcon: style.innerIcon } : base;
}

const sameIcons = (a: NotchStyle, b: NotchStyle): boolean => a.icon === b.icon && a.innerIcon === b.innerIcon;

/**
 * Double click on notch `notchIndex`: when its icons already are the chosen ones the notch goes away;
 * otherwise it takes the chosen icons and sizes.
 */
export function toggleNotch(panel: PatternPanel, notchIndex: number, style: NotchStyle): PatternPanel {
  const notch = panel.notches[notchIndex];
  if (!notch) return panel;
  if (sameIcons(notchStyleOf(notch), style)) return { ...panel, notches: panel.notches.filter((_, i) => i !== notchIndex) };
  return { ...panel, notches: panel.notches.map((n, i) => (i === notchIndex ? withNotchStyle(n, style) : n)) };
}

/**
 * Double click on control point `pointIndex`: marks a notch there, or, when one is already there,
 * toggles it (see toggleNotch). Every notch on the point is treated alike.
 */
export function toggleNotchAtPoint(panel: PatternPanel, pointIndex: number, style: NotchStyle): PatternPanel {
  if (pointIndex < 0 || pointIndex >= panel.points.length) return panel;
  const existing = notchesAtPoint(panel, pointIndex);
  if (existing.length) return existing.reduceRight((current, index) => toggleNotch(current, index, style), panel);
  const { edge, t } = notchPlacementForPoint(panel, pointIndex);
  return { ...panel, notches: [...panel.notches, withNotchStyle({ edge, t }, style)] };
}

/** "Reaplicar em todos os piques": every notch of every unlocked panel gets the chosen icons and sizes. */
export function reapplyNotchStyle(doc: PatternDocument, style: NotchStyle): PatternDocument {
  let changed = false;
  const panels = doc.panels.map((panel) => {
    if (panel.locked || !panel.notches.length) return panel;
    changed = true;
    return { ...panel, notches: panel.notches.map((notch) => withNotchStyle(notch, style)) };
  });
  return changed ? { ...doc, panels } : doc;
}
