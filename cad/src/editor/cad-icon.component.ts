import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';

// Editor icons drawn for Moldecraft on a 24×24 grid, as thin strokes in the text colour.
const cadIconMarkup: Record<string, string> = {
  select: '<path d="M5 3l14 7-6 2-2 6z"/>',
  rectangle: '<rect x="4" y="6" width="16" height="12" rx="1"/>',
  ellipse: '<ellipse cx="12" cy="12" rx="9" ry="6"/>',
  line: '<path d="M5 19L19 5"/>',
  curve: '<path d="M4 19c4 0 4-14 8-14s4 14 8 14"/>',
  freehand: '<path d="M4 20l1-4L16 5l3 3L8 19z"/><path d="M14 7l3 3"/>',
  points: '<path d="M12 4v4M12 16v4M4 12h4M16 12h4"/><circle cx="12" cy="12" r="1.6"/>',
  text: '<path d="M5 6V4h14v2M12 4v16M9 20h6"/>',
  allowance: '<path d="M6 5h9l4 4v10H6z" stroke-dasharray="2 2"/><path d="M8 8h6l3 3v6H8z"/>',
  hem: '<path d="M5 5h14v10H5z"/><path d="M5 19h14" stroke-dasharray="2 2"/><path d="M12 15v4"/>',
  notch: '<path d="M4 16h16"/><path d="M12 16V9"/><path d="M9.5 11.5L12 9l2.5 2.5"/>',
  dart: '<path d="M4 6h5l3 10 3-10h5"/><path d="M4 6v12h16V6"/>',
  fold: '<path d="M6 4v16" stroke-dasharray="2.5 2"/><path d="M6 4h10l3 4v12H6"/>',
  unfold: '<path d="M12 4v16" stroke-dasharray="2.5 2"/><path d="M12 4H6L3 8v12h9M12 4h6l3 4v12h-9"/>',
  measure: '<path d="M3 15L15 3l6 6L9 21z"/><path d="M7 11l2 2M10 8l2 2M13 5l2 2"/>',
  'zoom-in': '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4M8 11h6M11 8v6"/>',
  'zoom-out': '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4M8 11h6"/>',
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
  redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h3"/>',
  magnet: '<path d="M6 4v8a6 6 0 0 0 12 0V4"/><path d="M6 8h3M15 8h3M9 4v8a3 3 0 0 0 6 0V4"/>',
  guides: '<path d="M8 3v18M3 8h18"/>',
  rotate: '<path d="M20 11a8 8 0 1 1-3-6.3"/><path d="M20 4v5h-5"/>',
  'flip-vertical': '<path d="M4 12h16" stroke-dasharray="2 2"/><path d="M7 9l5-5 5 5zM7 15l5 5 5-5z"/>',
  'flip-horizontal': '<path d="M12 4v16" stroke-dasharray="2 2"/><path d="M9 7L4 12l5 5zM15 7l5 5-5 5z"/>',
  duplicate: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  print: '<path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M6 14h12v7H6z"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>',
  fit: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
  pencil: '<path d="M16 3l5 5L8 21H3v-5z"/>',
  check: '<path d="M4 12l5 5L20 6"/>',
  'chevron-down': '<path d="M6 9l6 6 6-6"/>',
  'chevron-right': '<path d="M9 6l6 6-6 6"/>',
  'chevron-left': '<path d="M15 6l-6 6 6 6"/>',
  'chevrons-right': '<path d="M6 7l5 5-5 5M13 7l5 5-5 5"/>',
  'chevrons-left': '<path d="M18 7l-5 5 5 5M11 7l-5 5 5 5"/>',
  sliders: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5V14M12 17.5v.5"/>',
  logo: '<path d="M12 2l8.7 5v10L12 22l-8.7-5V7z"/><path d="M3.3 7L12 12l8.7-5M12 12v10"/>',
  // Top bar and user menu.
  'show-measures': '<path d="M3 8h18v8H3z"/><path d="M7 8v3M11 8v4M15 8v3M19 8v4"/>',
  'hide-points': '<path d="M5 19l8-14 6 10"/><rect x="3.5" y="17.5" width="3" height="3"/><rect x="11.5" y="3.5" width="3" height="3"/><path d="M3 3l18 18"/>',
  'smooth-curves': '<path d="M3 17c3-8 6-8 9-4s6 4 9-4"/><circle cx="3" cy="17" r="1.2"/><circle cx="21" cy="9" r="1.2"/>',
  resize: '<path d="M4 4h6M4 4v6M20 20h-6M20 20v-6M4 4l6 6M20 20l-6-6"/><rect x="9" y="9" width="6" height="6" stroke-dasharray="2 1.5"/>',
  arrange: '<rect x="3" y="4" width="7" height="7" rx="1"/><rect x="14" y="4" width="7" height="7" rx="1"/><rect x="3" y="15" width="7" height="5" rx="1"/><rect x="14" y="15" width="7" height="5" rx="1"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  unlock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.5-2"/>',
  ghost: '<path d="M5 21V10a7 7 0 0 1 14 0v11l-2.5-2-2.3 2-2.2-2-2.2 2-2.3-2z"/><path d="M9.5 10v1M14.5 10v1"/>',
  more: '<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
  moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  export: '<path d="M12 15V3M7 8l5-5 5 5"/><path d="M5 13v7h14v-7"/>',
  folder: '<path d="M3 6a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/>',
  keyboard: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6 10h1M9 10h1M12 10h1M15 10h1M18 10h0M7 14h10"/>',
  power: '<path d="M12 3v8"/><path d="M6.3 7.3a8 8 0 1 0 11.4 0"/>',
  scissors: '<circle cx="6" cy="7" r="3"/><circle cx="6" cy="17" r="3"/><path d="M8.5 8.5L20 19M8.5 15.5L20 5"/>',
  clipboard: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 4h6v2H9z"/>',
  save: '<path d="M5 3h11l3 3v13a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z"/><path d="M8 3v5h7V3M8 21v-7h8v7"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5v.5"/>',
  loader: '<path d="M12 3a9 9 0 1 1-9 9"/>',
};

@Component({
  selector: 'mc-cad-icon',
  template: `<svg viewBox="0 0 24 24" [attr.width]="size()" [attr.height]="size()" fill="none" stroke="currentColor"
    stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" [innerHTML]="markup()"></svg>`,
  host: { 'aria-hidden': 'true', style: 'display:inline-flex' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadIconComponent {
  readonly name = input.required<string>();
  readonly size = input(16);
  private readonly sanitizer = inject(DomSanitizer);
  // The markup is our own constant table, never user input.
  protected readonly markup = computed<SafeHtml>(() => this.sanitizer.bypassSecurityTrustHtml(cadIconMarkup[this.name()] ?? ''));
}
