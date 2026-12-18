// Makes a box draggable by its header (the element marked data-drag-handle), kept inside the table
// area (its positioned parent, .cad-table). Used by the floating Conferência de Medidas and Tabela
// de Medidas. Until the first drag it sits in the top right corner (12 px from the edges); the box never causes page scroll.
import { Directive, ElementRef, inject, signal } from '@angular/core';
import { type FloatingPoint, clampFloatingPosition } from './cad-floating-position';

@Directive({
  selector: '[mcCadFloatingBox]',
  host: {
    '[style.left.px]': 'position()?.x ?? null',
    '[style.top.px]': 'position()?.y ?? 12',
    '[style.right.px]': 'position() ? null : 12',
    '(pointerdown)': 'startDrag($event)',
    '(pointermove)': 'drag($event)',
    '(pointerup)': 'endDrag($event)',
    '(pointercancel)': 'endDrag($event)',
  },
})
export class CadFloatingBoxDirective {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  /** Null until the person drags the box. */
  protected readonly position = signal<FloatingPoint | null>(null);
  private grab: { pointerId: number; offsetX: number; offsetY: number } | null = null;

  protected startDrag(event: PointerEvent): void {
    const target = event.target as HTMLElement;
    const handle = target.closest<HTMLElement>('[data-drag-handle]');
    if (!handle || target.closest('button, input, select, label') || event.button !== 0) return;
    const rect = this.host.nativeElement.getBoundingClientRect();
    this.grab = { pointerId: event.pointerId, offsetX: event.clientX - rect.left, offsetY: event.clientY - rect.top };
    handle.setPointerCapture(event.pointerId);
    event.preventDefault();
  }

  protected drag(event: PointerEvent): void {
    const grab = this.grab;
    const box = this.host.nativeElement;
    const area = box.offsetParent as HTMLElement | null;
    if (!grab || grab.pointerId !== event.pointerId || !area) return;
    const areaRect = area.getBoundingClientRect();
    this.position.set(
      clampFloatingPosition(
        { x: event.clientX - areaRect.left - grab.offsetX, y: event.clientY - areaRect.top - grab.offsetY },
        { width: box.offsetWidth, height: box.offsetHeight },
        { width: area.clientWidth, height: area.clientHeight },
      ),
    );
  }

  protected endDrag(event: PointerEvent): void {
    if (this.grab?.pointerId === event.pointerId) this.grab = null;
  }
}
