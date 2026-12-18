// The short message the Gradação tools show after an action ("Grades separadas com sucesso", "Gradação
// agrupada com sucesso", or why nothing happened). The pointer tools and the sidebar write it; the
// toast (cad-grade-toast.component.ts) shows it. One per editor session, like cad-line-draft.ts.
import { signal } from '@angular/core';
import type { EditorStateService } from './editor-state.service';

export interface CadGradeMessage {
  text: string;
  kind: 'success' | 'error';
}

const visibleMs = 4000;

/** What Gradação Automática says on a molde with no sizes ("Sem grade"). */
export const needsGradeSetupMessage = 'É necessário configurar a grade de tamanho.';

export class CadGradeNotice {
  readonly message = signal<CadGradeMessage | null>(null);
  private timer: ReturnType<typeof setTimeout> | undefined;

  show(text: string, kind: CadGradeMessage['kind'] = 'success'): void {
    clearTimeout(this.timer);
    this.message.set({ text, kind });
    this.timer = setTimeout(() => this.message.set(null), visibleMs);
  }
}

const noticesByEditor = new WeakMap<EditorStateService, CadGradeNotice>();

export function cadGradeNoticeFor(state: EditorStateService): CadGradeNotice {
  let notice = noticesByEditor.get(state);
  if (!notice) {
    notice = new CadGradeNotice();
    noticesByEditor.set(state, notice);
  }
  return notice;
}
