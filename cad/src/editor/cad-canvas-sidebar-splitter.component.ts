import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/** The right sidebar can be dragged between these widths, in pixels. */
export const sidebarMinWidthPx = 200;
export const sidebarMaxWidthPx = 420;
export const sidebarDefaultWidthPx = 237;

export function clampSidebarWidth(width: number): number {
  return Math.round(Math.min(Math.max(width, sidebarMinWidthPx), sidebarMaxWidthPx));
}

/**
 * The 4px bar between the cutting table and the right sidebar. Dragging it left widens the sidebar;
 * arrow keys move it 10px at a time.
 */
@Component({
  selector: 'mc-cad-canvas-sidebar-splitter',
  template: '',
  host: {
    class: 'cad-splitter',
    role: 'separator',
    tabindex: '0',
    'aria-label': 'Largura do painel lateral',
    'aria-orientation': 'vertical',
    '[attr.aria-valuenow]': 'width()',
    '[attr.aria-valuemin]': 'min',
    '[attr.aria-valuemax]': 'max',
    '(pointerdown)': 'start($event)',
    '(pointermove)': 'drag($event)',
    '(pointerup)': 'stop($event)',
    '(pointercancel)': 'stop($event)',
    '(keydown)': 'onKey($event)',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadCanvasSidebarSplitterComponent {
  readonly width = input.required<number>();
  readonly widthChange = output<number>();
  protected readonly min = sidebarMinWidthPx;
  protected readonly max = sidebarMaxWidthPx;
  private dragStart: { x: number; width: number } | null = null;

  protected start(event: PointerEvent): void {
    if (event.button !== 0) return;
    event.preventDefault();
    (event.currentTarget as Element).setPointerCapture?.(event.pointerId);
    this.dragStart = { x: event.clientX, width: this.width() };
  }

  protected drag(event: PointerEvent): void {
    if (!this.dragStart) return;
    this.widthChange.emit(clampSidebarWidth(this.dragStart.width - (event.clientX - this.dragStart.x)));
  }

  protected stop(event: PointerEvent): void {
    (event.currentTarget as Element).releasePointerCapture?.(event.pointerId);
    this.dragStart = null;
  }

  protected onKey(event: KeyboardEvent): void {
    const step = event.key === 'ArrowLeft' ? 10 : event.key === 'ArrowRight' ? -10 : 0;
    if (!step) return;
    event.preventDefault();
    // Keeps the arrow keys from also nudging the selected panel (the page listens on document).
    event.stopPropagation();
    this.widthChange.emit(clampSidebarWidth(this.width() + step));
  }
}
