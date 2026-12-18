import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CadSidebarIconComponent } from './cad-sidebar-icon.component';
import { cadGradeNoticeFor } from './cad-grade-notice';
import { EditorStateService } from './editor-state.service';

/** The pill that appears over the table after a Gradação action ("Grades separadas com sucesso."), for a few seconds. */
@Component({
  selector: 'mc-cad-grade-toast',
  imports: [CadSidebarIconComponent],
  template: `
    @if (notice.message(); as message) {
      <div class="grade-toast" [class.grade-toast-error]="message.kind === 'error'" role="status">
        <span class="grade-toast-icon"><mc-cad-sidebar-icon [name]="message.kind === 'error' ? 'minus' : 'check'" [size]="12" /></span>
        {{ message.text }}
      </div>
    }
  `,
  styles: `
    :host { display: contents; }
    .grade-toast {
      position: fixed; top: 52px; right: 300px; z-index: 900; display: flex; align-items: center; gap: 8px;
      max-width: 320px; padding: 10px 14px; border-radius: 6px; background: var(--mc-surface); color: var(--mc-text);
      box-shadow: 0 2px 10px rgb(var(--mc-ink-rgb) / 0.18); font: 12px/1.4 var(--mc-font-body);
    }
    .grade-toast-icon {
      display: inline-flex; align-items: center; justify-content: center; flex: 0 0 auto;
      width: 18px; height: 18px; border-radius: 50%; background: #27AE60; color: #fff;
    }
    .grade-toast-error .grade-toast-icon { background: #EB5757; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadGradeToastComponent {
  protected readonly notice = cadGradeNoticeFor(inject(EditorStateService));
}
