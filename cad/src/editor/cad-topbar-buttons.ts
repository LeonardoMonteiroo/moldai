// The icon buttons of the editor's top bar, left to right, with the names and shortcuts of the original.

export type CadTopbarButtonId =
  | 'zoom-in'
  | 'zoom-out'
  | 'undo'
  | 'redo'
  | 'snap'
  | 'guides'
  | 'show-measures'
  | 'hide-points'
  | 'smooth-curves'
  | 'resize'
  | 'rotate'
  | 'flip-vertical'
  | 'flip-horizontal'
  | 'arrange'
  | 'lock'
  | 'ghost'
  | 'print'
  | 'remove';

export interface CadTopbarButton {
  id: CadTopbarButtonId;
  label: string;
  /** Shown in the tooltip after the name, e.g. "⌘ + Z". Empty = none. */
  shortcut: string;
  /** Name in cad-icon.component.ts. */
  icon: string;
  /** Buttons of the same group sit together, with a divider before the next group. */
  group: number;
  /** On phones (≤575px) only these stay in the bar; the rest move to the "⋯" menu. */
  keepOnPhone: boolean;
}

export const cadTopbarButtons: readonly CadTopbarButton[] = [
  { id: 'zoom-in', label: 'Mais Zoom', shortcut: '⌘ + +', icon: 'zoom-in', group: 0, keepOnPhone: false },
  { id: 'zoom-out', label: 'Menos Zoom', shortcut: '⌘ + -', icon: 'zoom-out', group: 0, keepOnPhone: false },
  { id: 'undo', label: 'Desfazer', shortcut: '⌘ + Z', icon: 'undo', group: 1, keepOnPhone: true },
  { id: 'redo', label: 'Refazer', shortcut: '⌘ + Y', icon: 'redo', group: 1, keepOnPhone: true },
  { id: 'snap', label: 'Imã', shortcut: 'U', icon: 'magnet', group: 2, keepOnPhone: false },
  { id: 'guides', label: 'Guias', shortcut: 'I', icon: 'guides', group: 2, keepOnPhone: false },
  { id: 'show-measures', label: 'Mostrar Medidas', shortcut: '', icon: 'show-measures', group: 2, keepOnPhone: false },
  { id: 'hide-points', label: 'Esconder pontos', shortcut: '', icon: 'hide-points', group: 2, keepOnPhone: false },
  { id: 'smooth-curves', label: 'Suavizar Curvas', shortcut: '', icon: 'smooth-curves', group: 2, keepOnPhone: false },
  { id: 'resize', label: 'Redimensionar', shortcut: '', icon: 'resize', group: 3, keepOnPhone: false },
  { id: 'rotate', label: 'Rotacionar', shortcut: '', icon: 'rotate', group: 3, keepOnPhone: false },
  { id: 'flip-vertical', label: 'Inverter na Vertical', shortcut: '⌘ + K', icon: 'flip-vertical', group: 3, keepOnPhone: false },
  { id: 'flip-horizontal', label: 'Inverter na Horizontal', shortcut: '⌘ + L', icon: 'flip-horizontal', group: 3, keepOnPhone: false },
  { id: 'arrange', label: 'Reorganizar Painéis', shortcut: '', icon: 'arrange', group: 3, keepOnPhone: false },
  { id: 'lock', label: 'Travar', shortcut: '', icon: 'unlock', group: 4, keepOnPhone: false },
  { id: 'ghost', label: 'Fotografar Painéis na Tela', shortcut: 'G', icon: 'ghost', group: 4, keepOnPhone: false },
  { id: 'print', label: 'Imprimir', shortcut: '⌘ + P', icon: 'print', group: 5, keepOnPhone: false },
  { id: 'remove', label: 'Remover', shortcut: 'Backspace', icon: 'trash', group: 5, keepOnPhone: true },
];

/** "Desfazer (⌘ + Z)", or just the name when there is no shortcut. */
export function cadTopbarTooltip(button: Pick<CadTopbarButton, 'label' | 'shortcut'>): string {
  return button.shortcut ? `${button.label} (${button.shortcut})` : button.label;
}
