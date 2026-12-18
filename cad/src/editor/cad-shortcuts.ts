// Keyboard shortcuts of the editor, as in the original (⌘ on Mac, Ctrl elsewhere). The list shown to
// the person is in cad-shortcuts-dialog.component.ts; keep both in step.
import { type CadToolId, toolByKey } from './cad-tools';

export type CadShortcut =
  | { kind: 'tool'; tool: CadToolId }
  | {
      kind:
        | 'undo'
        | 'redo'
        | 'zoom-in'
        | 'zoom-out'
        | 'fit'
        | 'duplicate'
        | 'print'
        | 'save'
        | 'remove'
        | 'finish'
        | 'cancel'
        | 'toggle-snap'
        // No key sends it any more (I is Guias, as in the original); kept because the page still has a case for it.
        | 'toggle-grid'
        | 'toggle-guides'
        | 'toggle-ghost'
        | 'select-all'
        | 'copy'
        | 'cut'
        | 'paste';
    }
  | { kind: 'flip'; direction: 'horizontal' | 'vertical' }
  | { kind: 'cycle-panel'; step: 1 | -1 }
  | { kind: 'nudge'; dx: number; dy: number };

export type CadShortcutKind = CadShortcut['kind'];

export interface CadKeyPress {
  key: string;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}

const nudgeDirections: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

const commandKeys: Record<string, CadShortcut> = {
  y: { kind: 'redo' },
  '+': { kind: 'zoom-in' },
  // "=" is the unshifted "+" key on most keyboards.
  '=': { kind: 'zoom-in' },
  '-': { kind: 'zoom-out' },
  '0': { kind: 'fit' },
  k: { kind: 'flip', direction: 'vertical' },
  l: { kind: 'flip', direction: 'horizontal' },
  d: { kind: 'duplicate' },
  p: { kind: 'print' },
  s: { kind: 'save' },
  a: { kind: 'select-all' },
  c: { kind: 'copy' },
  x: { kind: 'cut' },
  v: { kind: 'paste' },
  arrowright: { kind: 'cycle-panel', step: 1 },
  arrowleft: { kind: 'cycle-panel', step: -1 },
};

export function cadShortcutFor(press: CadKeyPress): CadShortcut | null {
  const key = press.key.toLowerCase();
  if (press.metaKey || press.ctrlKey) {
    if (key === 'z') return { kind: press.shiftKey ? 'redo' : 'undo' };
    return commandKeys[key] ?? null;
  }
  if (press.altKey) return null;
  if (press.key === 'Backspace' || press.key === 'Delete') return { kind: 'remove' };
  if (press.key === 'Enter') return { kind: 'finish' };
  if (press.key === 'Escape') return { kind: 'cancel' };
  const nudge = nudgeDirections[press.key];
  if (nudge) {
    const step = press.shiftKey ? 1 : 0.1;
    return { kind: 'nudge', dx: nudge[0] * step, dy: nudge[1] * step };
  }
  // U, I and G toggle editor aids; every other letter or digit picks the tool with that key.
  if (key === 'u') return { kind: 'toggle-snap' };
  if (key === 'i') return { kind: 'toggle-guides' };
  if (key === 'g') return { kind: 'toggle-ghost' };
  const tool = toolByKey(press.key);
  return tool ? { kind: 'tool', tool: tool.id } : null;
}
