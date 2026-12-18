import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  cadZoomChoices,
  clampScale,
  fitSheetView,
  isPanGesture,
  maxZoomPercent,
  minZoomPercent,
  panViewBy,
  pixelsPerCmAt100,
  scaleOfPercent,
  stepZoomPercent,
  viewCenteredAtPercent,
  wheelZoomFactor,
  zoomViewAt,
} from './cad-view-math';
import { boundsCornerHandles } from './cad-render-handles';
import { fallbackPrintSizeCm, printSheetSize } from './cad-sheet-bounds';

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);

test('fitSheetView shows the whole 100 × 150 sheet in an 1100 × 900 viewport, centred', () => {
  const view = fitSheetView({ width: 100, height: 150 }, { width: 1100, height: 900 });
  const left = view.x;
  const right = view.x + 100 * view.scale;
  const top = view.y;
  const bottom = view.y + 150 * view.scale;
  assert.ok(left > 0 && top > 0 && right < 1100 && bottom < 900, 'sheet inside the viewport, with a margin');
  near(left, 1100 - right);
  near(top, 900 - bottom);
  // Height is the limiting side here: a bigger zoom would cut the sheet off.
  assert.ok(150 * view.scale > 900 * 0.9);
});

test('fitSheetView keeps the sheet clear of the ruler band', () => {
  const view = fitSheetView({ width: 100, height: 150 }, { width: 1100, height: 900 }, 20);
  assert.ok(view.x >= 20 && view.y >= 20);
  assert.ok(view.x + 100 * view.scale <= 1100 && view.y + 150 * view.scale <= 900);
  near(view.x - 20, 1100 - (view.x + 100 * view.scale));
});

test('fitSheetView never goes past the zoom limits', () => {
  assert.equal(fitSheetView({ width: 0.1, height: 0.1 }, { width: 1100, height: 900 }).scale, scaleOfPercent(maxZoomPercent));
  assert.equal(fitSheetView({ width: 1e7, height: 1e7 }, { width: 1100, height: 900 }).scale, scaleOfPercent(minZoomPercent));
});

test('wheel zoom keeps the table point under the pointer where it is', () => {
  const view = { scale: pixelsPerCmAt100, x: 120, y: 80 };
  const pointer = { x: 400, y: 300 };
  const worldBefore = { x: (pointer.x - view.x) / view.scale, y: (pointer.y - view.y) / view.scale };
  const zoomed = zoomViewAt(view, 1.5, pointer);
  near(zoomed.scale, view.scale * 1.5);
  near(zoomed.x + worldBefore.x * zoomed.scale, pointer.x);
  near(zoomed.y + worldBefore.y * zoomed.scale, pointer.y);
});

test('wheel up zooms in, wheel down zooms out, lines count for more than pixels', () => {
  assert.ok(wheelZoomFactor(-100, 0, false) > 1);
  assert.ok(wheelZoomFactor(100, 0, false) < 1);
  near(wheelZoomFactor(-100, 0, false) * wheelZoomFactor(100, 0, false), 1);
  assert.ok(wheelZoomFactor(-3, 1, false) > wheelZoomFactor(-3, 0, false));
  assert.ok(wheelZoomFactor(-1e6, 0, true) < Math.exp(4.1), 'one event cannot jump wildly');
});

test('zoomViewAt clamps the scale to 1%–500%', () => {
  const anchor = { x: 10, y: 10 };
  const big = zoomViewAt({ scale: scaleOfPercent(400), x: 0, y: 0 }, 10, anchor);
  near(big.scale, scaleOfPercent(500));
  const small = zoomViewAt({ scale: scaleOfPercent(2), x: 0, y: 0 }, 0.01, anchor);
  near(small.scale, scaleOfPercent(1));
  assert.equal(clampScale(1e9), scaleOfPercent(500));
});

test('middle button and Space+drag pan the view; other buttons do not', () => {
  assert.equal(isPanGesture(1, false), true);
  assert.equal(isPanGesture(0, true), true);
  assert.equal(isPanGesture(0, false), false);
  assert.equal(isPanGesture(2, false), false);
  const view = { scale: 20, x: 100, y: 50 };
  assert.deepEqual(panViewBy(view, -30, 12), { scale: 20, x: 70, y: 62 });
});

test('the + and − buttons step 25 points and stop at 1% and 500%', () => {
  assert.equal(stepZoomPercent(100, 1), 125);
  assert.equal(stepZoomPercent(125, -1), 100);
  assert.equal(stepZoomPercent(490, 1), 500);
  assert.equal(stepZoomPercent(500, 1), 500);
  assert.equal(stepZoomPercent(10, -1), 1);
  assert.equal(stepZoomPercent(1, -1), 1);
});

test('the zoom list goes from 1% to 500%, ascending, without repeats', () => {
  assert.deepEqual(cadZoomChoices, [1, 2, 3, 5, 10, 20, 30, 40, 50, 75, 100, 125, 150, 200, 250, 300, 350, 400, 450, 500]);
  assert.equal(Math.max(...cadZoomChoices), maxZoomPercent);
  assert.equal(Math.min(...cadZoomChoices), minZoomPercent);
  assert.deepEqual([...cadZoomChoices], [...cadZoomChoices].sort((a, b) => a - b));
  assert.equal(new Set(cadZoomChoices).size, cadZoomChoices.length);
});

test('centring a panel at 150% puts its middle in the middle of the visible area', () => {
  const box = { minX: 10, minY: 20, maxX: 30, maxY: 60 };
  const view = viewCenteredAtPercent(box, 150, { width: 1000, height: 800 });
  near(view.scale, scaleOfPercent(150));
  near(view.x + 20 * view.scale, 500);
  near(view.y + 40 * view.scale, 400);
  const withRulers = viewCenteredAtPercent(box, 150, { width: 1000, height: 800 }, 20);
  near(withRulers.x + 20 * view.scale, 510);
});

test('the print area of a molde, with the 100 × 150 fallback for a missing or invalid side', () => {
  assert.deepEqual(printSheetSize({ printWidthCm: 110, printHeightCm: 150 }), { width: 110, height: 150 });
  assert.deepEqual(printSheetSize(undefined), fallbackPrintSizeCm);
  assert.deepEqual(printSheetSize({ printWidthCm: 0, printHeightCm: -3 }), { width: 100, height: 150 });
  assert.deepEqual(fallbackPrintSizeCm, { width: 100, height: 150 });
});

test('transform handles sit on the four corners of the box', () => {
  assert.deepEqual(boundsCornerHandles({ minX: 1, minY: 2, maxX: 11, maxY: 22 }), [
    { x: 1, y: 2 },
    { x: 11, y: 2 },
    { x: 11, y: 22 },
    { x: 1, y: 22 },
  ]);
});

test("at 100% a 100 cm sheet is 1000 px wide, as in the original rulers (10 cm every 100 px)", () => {
  assert.equal(pixelsPerCmAt100, 10);
  assert.equal(100 * scaleOfPercent(100), 1000);
});
