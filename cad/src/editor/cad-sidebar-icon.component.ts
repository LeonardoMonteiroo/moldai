import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';

// Small icons of the right sidebar, drawn for Moldecraft on a 24×24 grid as thin strokes.
// Kept apart from cad-icon.component.ts so the sidebar does not depend on the toolbox's icon set.
const sidebarIconMarkup: Record<string, string> = {
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  'eye-off': '<path d="M6.6 6.6C3.7 8.4 2 12 2 12s3.6 7 10 7c2 0 3.7-.6 5.2-1.6M10 5.2c.6-.1 1.3-.2 2-.2 6.4 0 10 7 10 7a17 17 0 0 1-2.4 3.3"/><path d="M3 3l18 18"/>',
  grades: '<path d="M9 9h9l3 3v9H9z"/><path d="M6 15H3V3h9l3 3v3"/><path d="M6 6h3"/>',
  'grades-off': '<path d="M9 9h9l3 3v9H9z"/><path d="M6 15H3V3h9l3 3v3"/><path d="M2 22L22 2"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  unlock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.6-1.7"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v5M14 11v5"/>',
  locate: '<circle cx="12" cy="12" r="6"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>',
  rotate: '<path d="M20 11a8 8 0 1 1-2.4-5.7"/><path d="M20 3v5h-5"/>',
  swap: '<path d="M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4"/>',
  fabric: '<path d="M12 3s6 6.4 6 11a6 6 0 0 1-12 0c0-4.6 6-11 6-11z"/><path d="M3 21L21 3"/>',
  'allowance-area': '<path d="M3 3h18v18H3z" stroke-dasharray="2.5 2"/><path d="M7 7h10v10H7z"/><path d="M3 9l6-6M3 15L15 3M15 21l6-6M9 21L21 9"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6h1M4 12h1M4 18h1"/>',
  'chevron-up': '<path d="M6 15l6-6 6 6"/>',
  'chevron-down': '<path d="M6 9l6 6 6-6"/>',
  minus: '<path d="M5 12h14"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  'arrows-horizontal': '<path d="M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4"/>',
  'arrows-vertical': '<path d="M12 3v18M8 7l4-4 4 4M8 17l4 4 4-4"/>',
  check: '<path d="M4 12l5 5L20 6"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 17l-5.4 2.8 1.1-6.1-4.5-4.3 6.1-.8z"/>',
};

@Component({
  selector: 'mc-cad-sidebar-icon',
  template: `<svg viewBox="0 0 24 24" [attr.width]="size()" [attr.height]="size()" fill="none" stroke="currentColor"
    stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" [innerHTML]="markup()"></svg>`,
  host: { 'aria-hidden': 'true', style: 'display:inline-flex' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadSidebarIconComponent {
  readonly name = input.required<string>();
  readonly size = input(14);
  private readonly sanitizer = inject(DomSanitizer);
  // The markup is our own constant table, never user input.
  protected readonly markup = computed<SafeHtml>(() => this.sanitizer.bypassSecurityTrustHtml(sidebarIconMarkup[this.name()] ?? ''));
}
