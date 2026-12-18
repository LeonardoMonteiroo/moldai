// Digitalização de Painéis: a click on the table asks for a photo of a paper molde and lays it,
// faded, under the panels, so its outline can be traced with the Linha tool. The photo is only kept
// for this editor session (it is not saved with the molde).
import { signal } from '@angular/core';
import type { Vec } from './pattern-geometry';
import type { CadPointerContext, CadPointerDown, CadPointerDrag, CadToolDownHandler } from './cad-pointer-context';
import { backgroundImageSizeCm } from './tool-digitize';

/** Photo shown under the panels; position and size in table centimetres. */
export interface CadBackgroundImage {
  url: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export class CadDigitizeBackground {
  readonly image = signal<CadBackgroundImage | null>(null);

  /** Opens the file picker; must run inside a click so the browser allows it. */
  pickImage(topLeft: Vec, onPlaced: () => void): void {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.addEventListener('change', () => {
      const file = input.files?.[0];
      if (file) this.placeImage(file, topLeft, onPlaced);
    });
    input.click();
  }

  clear(): void {
    const current = this.image();
    if (current) URL.revokeObjectURL(current.url);
    this.image.set(null);
  }

  private placeImage(file: File, topLeft: Vec, onPlaced: () => void): void {
    const url = URL.createObjectURL(file);
    const picture = new Image();
    picture.onload = () => {
      const size = backgroundImageSizeCm(picture.naturalWidth, picture.naturalHeight);
      this.clear();
      this.image.set({ url, x: topLeft.x, y: topLeft.y, ...size });
      onPlaced();
    };
    picture.onerror = () => URL.revokeObjectURL(url);
    picture.src = url;
  }
}

/** The photo goes where the table was clicked; then the Linha tool is ready to trace it. */
export function digitizeToolHandler(background: CadDigitizeBackground): CadToolDownHandler {
  return (ctx: CadPointerContext, down: CadPointerDown): CadPointerDrag | null => {
    background.pickImage(ctx.snap(down.world), () => ctx.state.tool.set('line'));
    return null;
  };
}
