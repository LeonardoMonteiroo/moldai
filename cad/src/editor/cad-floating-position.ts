// Where a draggable floating box (Conferência de Medidas, Tabela de Medidas) may sit inside the
// table area. Pure so it is tested without a browser. The box never leaves the area, so dragging it
// can never make the page scroll.
export interface FloatingPoint {
  x: number;
  y: number;
}

export interface FloatingSize {
  width: number;
  height: number;
}

/** Keeps the whole box inside the area; a box bigger than the area sticks to its top-left corner. */
export function clampFloatingPosition(position: FloatingPoint, box: FloatingSize, area: FloatingSize): FloatingPoint {
  const maxX = Math.max(0, area.width - box.width);
  const maxY = Math.max(0, area.height - box.height);
  return { x: Math.min(Math.max(position.x, 0), maxX), y: Math.min(Math.max(position.y, 0), maxY) };
}
