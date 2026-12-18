// The active tool as a signal that refuses tools the account cannot use (the Encaixe module tools, see
// moduleLockedTools in cad-tools.ts). Every route that picks a tool (toolbox click, shortcut key,
// "tool.set" anywhere in the editor) goes through the same guard, so none can bypass it.
import { type WritableSignal, signal } from '@angular/core';
import { type CadToolId, isToolAvailable } from './cad-tools';

export function createActiveToolSignal(initial: CadToolId): WritableSignal<CadToolId> {
  const tool = signal<CadToolId>(initial);
  const setUnguarded = tool.set.bind(tool);
  tool.set = (id: CadToolId) => {
    if (isToolAvailable(id)) setUnguarded(id);
  };
  tool.update = (change: (current: CadToolId) => CadToolId) => tool.set(change(tool()));
  return tool;
}
