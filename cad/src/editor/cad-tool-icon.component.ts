import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import type { CadToolId, CadToolSection } from './cad-tools';

// Toolbox icons drawn for Moldecraft on a 24×24 grid, thin strokes in the current text colour.
// One per tool, plus one per toolbox section (shown in the expanded toolbox headers).
const toolIconMarkup: Record<CadToolId, string> = {
  select: '<path d="M6 4l12 6.5-5.2 1.6L10.5 18z"/>',
  // Construção
  rectangle: '<rect x="4" y="7" width="16" height="10" rx="1"/>',
  ellipse: '<ellipse cx="12" cy="12" rx="8.5" ry="5.5"/>',
  line: '<path d="M5 19L19 5"/>',
  curve: '<path d="M5 19C7 9 15 15 19 5"/>',
  extend: '<path d="M3 12h3M8 12h3M13 12h5"/><path d="M15 9l3 3-3 3"/><path d="M21 6v12"/>',
  freehand: '<path d="M4 20l1.2-4.2L15.5 5.5l3 3L8.2 18.8z"/><path d="M13.5 7.5l3 3"/>',
  points: '<path d="M12 3.5v5M12 15.5v5M3.5 12h5M15.5 12h5"/><circle cx="12" cy="12" r="1.5"/>',
  text: '<path d="M6 7V5h12v2M12 5v14M9.5 19h5"/>',
  digitize: '<path d="M4 8h3l1.5-2h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.2"/>',
  perimeter: '<path d="M5 5h10l4 4v10H5z" stroke-dasharray="3 2"/><path d="M9 15l2.5-2.5L13 14l3-3"/>',
  // Modelagem
  generate: '<path d="M5 6h9l2 3h3v10H5z"/><path d="M12 11v5M9.5 13.5h5"/>',
  allowance: '<path d="M4 4h12l4 4v12H4z" stroke-dasharray="2 2"/><path d="M7.5 7.5h7l2 2v7h-9z"/>',
  hem: '<path d="M5 4h14v11H5z"/><path d="M5 19h14" stroke-dasharray="2 2"/><path d="M8 15v4M16 15v4"/>',
  notch: '<path d="M4 17h16"/><path d="M12 17v-7"/><path d="M9.5 12.5L12 10l2.5 2.5"/>',
  dart: '<path d="M4 5h5l3 9 3-9h5"/><path d="M4 5v14h16V5"/>',
  fold: '<path d="M7 4v16" stroke-dasharray="2.5 2"/><path d="M7 4h9l3 4v12H7"/>',
  unfold: '<path d="M12 4v16" stroke-dasharray="2.5 2"/><path d="M12 4H7L4 8v12h8M12 4h5l3 4v12h-8"/>',
  align: '<path d="M4 20h16"/><rect x="5" y="8" width="4" height="9" rx=".5"/><rect x="11" y="4" width="4" height="13" rx=".5"/><path d="M17 12h3"/>',
  parallel: '<path d="M4 17L17 4M7 20L20 7"/>',
  measure: '<path d="M3 15L15 3l6 6L9 21z"/><path d="M7 11l2 2M10 8l2 2M13 5l2 2"/>',
  proximity: '<path d="M4 8c3-3 6-3 8 0"/><path d="M12 16c2 3 5 3 8 0"/><path d="M8 13h8"/><path d="M14 11l2 2-2 2M10 11l-2 2 2 2"/>',
  join: '<path d="M4 5h6v14H4zM14 5h6v14h-6z"/><path d="M10 12h4" stroke-dasharray="1.5 1.5"/>',
  sizeTable: '<rect x="4" y="4" width="16" height="16" rx="1.5"/><path d="M4 9h16M4 14.5h16M10 4v16"/>',
  groupGrade: '<rect x="3.5" y="9" width="5" height="9"/><rect x="9.5" y="7" width="5" height="11"/><rect x="15.5" y="5" width="5" height="13"/><path d="M4 21h16"/>',
  // Gradação
  grade: '<rect x="4" y="9" width="10" height="11"/><path d="M8 5h12v11" stroke-dasharray="2 1.6"/><path d="M14 9l4-4"/>',
  autoGrade: '<rect x="3.5" y="10" width="9" height="10"/><path d="M7 6.5h10v10M10.5 3h10v10" stroke-dasharray="2 1.6"/>',
  copyGrade: '<rect x="4" y="9" width="10" height="11"/><rect x="10" y="4" width="10" height="11" stroke-dasharray="2 1.6"/><circle cx="14" cy="9" r="1.3"/>',
  // Encaixe
  groupPanels: '<rect x="3" y="3" width="18" height="18" rx="2" stroke-dasharray="2.5 2"/><rect x="6.5" y="7" width="5" height="7"/><rect x="13" y="10" width="4.5" height="7"/>',
  safetyMargin: '<rect x="3" y="3" width="18" height="18" rx="2" stroke-dasharray="2.5 2"/><rect x="7.5" y="7.5" width="9" height="9" rx="1"/>',
  cutPoint: '<circle cx="6.5" cy="7" r="2.5"/><circle cx="6.5" cy="17" r="2.5"/><path d="M8.6 8.4L20 17M8.6 15.6L20 7"/>',
};

const sectionIconMarkup: Record<CadToolSection, string> = {
  construction: '<rect x="4" y="7" width="16" height="10" rx="1"/>',
  patternMaking: '<path d="M5 6h9l2 3h3v10H5z"/>',
  grading: '<rect x="4" y="9" width="10" height="11"/><path d="M8 5h12v11" stroke-dasharray="2 1.6"/>',
  marker: '<rect x="4" y="4" width="16" height="16" rx="1.5"/><path d="M4 12h16M12 4v16"/>',
};

/** Icon of a toolbox tool (`name` = CadToolId) or section (`name` = CadToolSection). */
@Component({
  selector: 'mc-cad-tool-icon',
  template: `<svg viewBox="0 0 24 24" [attr.width]="size()" [attr.height]="size()" fill="none" stroke="currentColor"
    stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" [innerHTML]="markup()"></svg>`,
  host: { 'aria-hidden': 'true', style: 'display:inline-flex' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadToolIconComponent {
  readonly name = input.required<CadToolId | CadToolSection>();
  readonly size = input(18);
  private readonly sanitizer = inject(DomSanitizer);
  // The markup comes from the constant tables above, never from user input.
  protected readonly markup = computed<SafeHtml>(() => {
    const name = this.name();
    const markup = (toolIconMarkup as Record<string, string>)[name] ?? (sectionIconMarkup as Record<string, string>)[name] ?? '';
    return this.sanitizer.bypassSecurityTrustHtml(markup);
  });
}
