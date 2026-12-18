// What the "Imprimir Molde" dialog collects, with its defaults and its validation. Lengths in centimetres.
import type { PatternDocument } from './pattern-model';
import { type UserSettings, readUserSettings } from '../user-settings';

export type PrintPaperKind = 'a4' | 'a3' | 'letter' | 'plotter' | 'custom' | 'total';
export type PrintOrientation = 'portrait' | 'landscape';

export interface PrintMargins {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface PrintSettings {
  showName: boolean;
  showTexts: boolean;
  showSeamAllowance: boolean;
  blankPages: boolean;
  /** "Linhas tracejadas": the lines of the sizes that are not the base size print dashed. The seam allowance is always dashed. */
  dashedLines: boolean;
  paper: PrintPaperKind;
  plotterWidthCm: number;
  customWidthCm: number;
  customHeightCm: number;
  /** "Customizar Margens" off means the default margin on every side. */
  customMargins: boolean;
  margins: PrintMargins;
  orientation: PrintOrientation;
  /** Indices into doc.sizes of the sizes to print. */
  sizes: number[];
  /** One file per size instead of one file with all of them. */
  individually: boolean;
  /** Panels that are not graded (their points never move between sizes). */
  includeUngraded: boolean;
}

/** Same default as the original's margin fields (0,5 cm on every side). */
export const defaultMarginCm = 0.5;

/**
 * The paper and orientation start as the person chose them in Configurações Pessoais (A4, retrato when nothing was
 * saved); `user` is a parameter so tests do not depend on the browser's storage.
 */
export function defaultPrintSettings(
  doc: Pick<PatternDocument, 'baseSize' | 'sizes'>,
  user: Pick<UserSettings, 'paper' | 'orientation'> = readUserSettings(),
): PrintSettings {
  return {
    showName: true,
    showTexts: true,
    showSeamAllowance: true,
    blankPages: false,
    dashedLines: false,
    paper: user.paper,
    plotterWidthCm: 90,
    customWidthCm: 21,
    customHeightCm: 29.7,
    customMargins: false,
    margins: { top: defaultMarginCm, right: defaultMarginCm, bottom: defaultMarginCm, left: defaultMarginCm },
    orientation: user.orientation,
    // The base size starts selected so that a graded molde does not print empty by default.
    sizes: doc.baseSize >= 0 && doc.baseSize < doc.sizes.length ? [doc.baseSize] : [],
    individually: false,
    includeUngraded: true,
  };
}

/** The sizes picked in "Grades", in the molde's order and without indices that no longer exist. */
export function selectedSizeIndices(settings: PrintSettings, sizeCount: number): number[] {
  return [...new Set(settings.sizes)].filter((i) => i >= 0 && i < sizeCount).sort((a, b) => a - b);
}
