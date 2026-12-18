// The original shows only the empty sheet for an empty molde, with nothing laid over it. The ready-made
// bases (Saia reta, Corpo básico) are our own extra, so they are offered in the sidebar help instead,
// and only while the molde has nothing drawn yet. Pure so it can be tested without the editor.

/** The parts of the molde document that count as "something drawn". */
export interface DrawnContent {
  panels: readonly unknown[];
  lines: readonly unknown[];
  texts: readonly unknown[];
}

/** True only for a completely empty molde: no panels, no construction lines and no texts. */
export function offersReadyBases(doc: DrawnContent): boolean {
  return doc.panels.length === 0 && doc.lines.length === 0 && doc.texts.length === 0;
}
