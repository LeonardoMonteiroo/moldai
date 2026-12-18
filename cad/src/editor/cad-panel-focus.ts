// "Centralizar": moves the table so a panel sits in the middle of the visible area (Painéis cards and
// the locate icons of the Propriedades block). The visible size comes from CadCommandsService.viewport,
// which the editor page keeps current.
import { type PatternPanel, panelTableBounds } from './pattern-model';
import { viewCenteredOn } from './panel-transform';
import type { EditorStateService } from './editor-state.service';
import type { CadCommandsService } from './cad-commands.service';

export function centerViewOnPanel(state: EditorStateService, commands: CadCommandsService, panel: PatternPanel): void {
  const view = viewCenteredOn(panelTableBounds(panel), state.view(), commands.viewport());
  if (view) state.view.set(view);
}
