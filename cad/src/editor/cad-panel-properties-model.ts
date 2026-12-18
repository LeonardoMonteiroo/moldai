// The choices and the "Aplicar em todos os painéis" rule of the panel's Propriedades block, as plain
// data and functions so they can be tested without Angular.
import { type PanelRotation, type PatternDocument, type PatternPanel } from './pattern-model';

/** "Tam. do texto" in cm: 0,2 to 2 cm (the original's list is cut at 2 cm): 0,2 / 0,25 / 0,3, then 0,4 to 2 in steps of 0,1. */
export const panelTextSizes: number[] = [
  0.2, 0.25, 0.3,
  ...Array.from({ length: 17 }, (_, i) => Math.round((0.4 + i * 0.1) * 10) / 10),
];

export const panelRotationChoices: { value: PanelRotation; label: string }[] = [
  { value: 'free', label: 'Livre' },
  { value: '90', label: '90 º' },
  { value: '180', label: '180 º' },
  { value: 'none', label: 'Sem Rotação' },
];

/** "Remover todos os piques" works only while the panel has notches (the button is disabled otherwise). */
export function canRemoveAllNotches(panel: Pick<PatternPanel, 'notches'>): boolean {
  return panel.notches.length > 0;
}

/** The list, plus the panel's own size when it is not one of the choices (older or imported moldes). */
export function textSizeChoices(own: number): number[] {
  return panelTextSizes.includes(own) ? panelTextSizes : [...panelTextSizes, own].sort((a, b) => a - b);
}

/** Copies one panel's cutting properties (not its name, shape or position) to every panel of the molde. */
export function applyPropertiesToAllPanels(doc: PatternDocument, source: PatternPanel): PatternDocument {
  const shared = {
    textSize: source.textSize,
    grainAngle: source.grainAngle,
    rotationAllowed: source.rotationAllowed,
    allowMirror: source.allowMirror,
    tubularFold: source.tubularFold,
    showReference: source.showReference,
    showQuantity: source.showQuantity,
    cutQuantity: source.cutQuantity,
  };
  return { ...doc, panels: doc.panels.map((panel) => ({ ...panel, ...shared })) };
}
