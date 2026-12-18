// Runs the shortcuts that the editor page's own key handler (cad-page.component.ts) has no case for.
// The top bar listens to the same key presses and runs only these, so no key runs twice. If the page
// starts calling runTopbarShortcut itself, remove the top bar's key listener.
import { type CadShortcut, type CadShortcutKind } from './cad-shortcuts';
import { type CadCommandsService } from './cad-commands.service';
import { type EditorStateService } from './editor-state.service';

/** The cases of CadPageComponent.onKeyDown. */
export const kindsRunByCadPage: ReadonlySet<CadShortcutKind> = new Set<CadShortcutKind>([
  'tool',
  'undo',
  'redo',
  'zoom-in',
  'zoom-out',
  'fit',
  'flip',
  'duplicate',
  'print',
  'save',
  'remove',
  'nudge',
  'finish',
  'cancel',
  'toggle-snap',
  'toggle-grid',
]);

/** Returns false when the shortcut is not one of the top bar's. */
export function runTopbarShortcut(action: CadShortcut, commands: CadCommandsService, state: EditorStateService): boolean {
  switch (action.kind) {
    case 'toggle-guides':
      state.display.guides.update((on) => !on);
      return true;
    case 'toggle-ghost':
      if (state.doc().panels.length) commands.toggleGhost();
      return true;
    case 'select-all':
      commands.selectAll();
      return true;
    case 'cycle-panel':
      commands.selectNeighbourPanel(action.step);
      return true;
    // ⌘X / ⌘C / ⌘V only work with Selecionar, as the original's shortcut list says.
    case 'copy':
      if (state.tool() === 'select') commands.copy();
      return true;
    case 'cut':
      if (state.tool() === 'select') commands.cut();
      return true;
    case 'paste':
      if (state.tool() === 'select') commands.paste();
      return true;
    default:
      return false;
  }
}
