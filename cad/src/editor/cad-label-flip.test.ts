import { test } from 'node:test';
import assert from 'node:assert/strict';
import { labelScaleFor, labelTransformFor, reflectAboutAnchor } from './cad-label-flip';
import { emptyPatternDocument, rectanglePanel } from './pattern-model';
import { addPanel, flipPanel } from './pattern-operations';
import { patternToSvg } from './pattern-export';
import { buildPrintContent } from './cad-print-content';
import { defaultPrintSettings } from './cad-print-settings';

const anchor = { x: 10, y: 4 };

test('labelTransformFor: Inverter na Vertical leaves the text upside down and mirrored, na Horizontal only mirrors it', () => {
  assert.equal(labelTransformFor({ x: false, y: false }, anchor), null);
  // Inverter na Vertical (swaps left and right) = labelFlip.x: point reflection + left-right mirror.
  assert.equal(labelTransformFor({ x: true, y: false }, anchor), 'translate(10 4) scale(1 -1) translate(-10 -4)');
  // Inverter na Horizontal (swaps top and bottom) = labelFlip.y: mirrored only.
  assert.equal(labelTransformFor({ x: false, y: true }, anchor), 'translate(10 4) scale(-1 1) translate(-10 -4)');
  // Both: a 180 degree turn of the text.
  assert.equal(labelTransformFor({ x: true, y: true }, anchor), 'translate(10 4) scale(-1 -1) translate(-10 -4)');
});

test('the PDF print reflects a label origin around the anchor with the same scale', () => {
  assert.deepEqual(reflectAboutAnchor({ x: 7, y: 5 }, anchor, labelScaleFor({ x: true, y: false })), { x: 7, y: 3 });
  assert.deepEqual(reflectAboutAnchor({ x: 7, y: 5 }, anchor, labelScaleFor({ x: false, y: true })), { x: 13, y: 5 });
});

test('canvas, SVG export and print all carry the flipped label', () => {
  const panel = flipPanel(rectanglePanel('gola', 5, 45.5, { x: 10, y: 10 }), 'horizontal');
  const doc = addPanel(emptyPatternDocument(), panel);
  assert.match(patternToSvg(doc, 'molde'), /text-anchor="middle" transform="translate\([^"]*scale\(1 -1\)/);
  const printed = buildPrintContent(doc, { ...defaultPrintSettings(doc, { paper: 'a4', orientation: 'portrait' }), showTexts: true });
  const labels = printed.labels.filter((label) => label.scaleY === -1);
  assert.ok(labels.length >= 2, 'name and cortar text are printed upside down');
});
