// Whether Shift is down. The canvas passes pointer events without modifier keys to the controller,
// so the Elipse tool (Shift draws a circle) reads the keyboard itself.
let shiftDown = false;

if (typeof document !== 'undefined') {
  const follow = (event: KeyboardEvent) => {
    shiftDown = event.shiftKey;
  };
  document.addEventListener('keydown', follow);
  document.addEventListener('keyup', follow);
  window.addEventListener('blur', () => (shiftDown = false));
}

export const isShiftHeld = (): boolean => shiftDown;
