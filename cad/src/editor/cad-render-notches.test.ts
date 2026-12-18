// Run with `npm test`. The geometry of the notch icons: sized in mm, outward from the panel, on every size line.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distance } from './pattern-geometry';
import { type NotchOutlineIcon, type PatternNotch, emptyPatternDocument, rectanglePanel } from './pattern-model';
import { notchMark, panelNotchLayers, panelNotchMarks } from './cad-render-notches';
import { defaultNotchStyle, toggleNotchAtPoint } from './tool-notch';
import { isPointGraded } from './pattern-grade-offsets';
import { tshirtDocument } from './tshirt-template';

const near = (actual: number, expected: number, tolerance = 0.01) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not within ${tolerance} of ${expected}`);

const icons: NotchOutlineIcon[] = ['dash', 't', 'continuous', 'fused', 'triple', 'arrow', 'text', 'size', 'u'];

// 20 x 10 at the origin; the notch is in the middle of the top edge, (10, 0), and "out" is up (negative y).
const withNotch = (notch: Partial<PatternNotch>) => ({ ...rectanglePanel('Frente', 20, 10, { x: 0, y: 0 }), notches: [{ edge: 0, t: 0.5, ...notch }] });
const longest = (segments: { x1: number; y1: number; x2: number; y2: number }[]) =>
  Math.max(...segments.map((s) => distance({ x: s.x1, y: s.y1 }, { x: s.x2, y: s.y2 })));

test('every outline icon draws something', () => {
  for (const icon of icons) {
    const mark = notchMark(withNotch({ icon, heightMm: 6 }), 0, 'M');
    assert.ok(mark && (mark.segments.length > 0), `${icon} has segments`);
    assert.ok(mark.path.startsWith('M'), `${icon} has a path`);
  }
});

test('a dash is a tick of the notch height in mm, going out of the panel', () => {
  const mark = notchMark(withNotch({ icon: 'dash', heightMm: 8 }), 0, 'M')!;
  assert.equal(mark.segments.length, 1);
  const [tick] = mark.segments;
  near(distance({ x: tick.x1, y: tick.y1 }, { x: tick.x2, y: tick.y2 }), 0.8);
  near(tick.x1, 10);
  near(tick.y1, 0);
  assert.ok(tick.y2 < tick.y1, 'out of the top edge means up');
});

test('the icon scales with the height in mm', () => {
  for (const icon of icons) {
    const small = notchMark(withNotch({ icon, heightMm: 4 }), 0, 'M')!;
    const large = notchMark(withNotch({ icon, heightMm: 8 }), 0, 'M')!;
    near(longest(large.segments), longest(small.segments) * 2, 0.002);
  }
});

test('a T has a cross bar as wide as it is tall; a fused notch is two ticks side by side', () => {
  const t = notchMark(withNotch({ icon: 't', heightMm: 10 }), 0, 'M')!;
  assert.equal(t.segments.length, 2);
  near(Math.max(...t.segments.map((s) => Math.abs(s.x2 - s.x1))), 1);
  const fused = notchMark(withNotch({ icon: 'fused', heightMm: 10 }), 0, 'M')!;
  assert.equal(fused.segments.length, 2);
  assert.ok(Math.abs(fused.segments[0].x1 - fused.segments[1].x1) > 0.1);
});

test('a continuous notch crosses the outline; an arrow ends with a head on it; a U rests on it', () => {
  const continuous = notchMark(withNotch({ icon: 'continuous', heightMm: 6 }), 0, 'M')!.segments[0];
  assert.ok(Math.min(continuous.y1, continuous.y2) < 0 && Math.max(continuous.y1, continuous.y2) > 0);
  const arrow = notchMark(withNotch({ icon: 'arrow', heightMm: 6 }), 0, 'M')!;
  assert.equal(arrow.segments.length, 3);
  const u = notchMark(withNotch({ icon: 'u', heightMm: 6 }), 0, 'M')!;
  assert.ok(u.segments.length >= 4);
  near(Math.max(...u.segments.flatMap((s) => [s.y1, s.y2])), 0, 0.001);
});

test('the Texto icon writes the notch number and Tamanho writes the size name', () => {
  const text = notchMark(withNotch({ icon: 'text' }), 0, 'G')!;
  assert.deepEqual(text.labels.map((l) => l.text), ['1']);
  assert.ok(text.segments.length > 0);
  const size = notchMark(withNotch({ icon: 'size' }), 0, 'G')!;
  assert.deepEqual(size.labels.map((l) => l.text), ['G']);
});

test('the inner icon sits inside the panel, sized in mm', () => {
  const cross = notchMark(withNotch({ icon: 'dash', innerIcon: 'cross', innerSizeMm: 4 }), 0, 'M')!;
  assert.equal(cross.segments.length, 3);
  const inner = cross.segments.slice(1);
  near(longest(inner), 0.4);
  assert.ok(inner.every((s) => s.y1 > 0 && s.y2 > 0), 'inside means below the top edge');
  const dot = notchMark(withNotch({ innerIcon: 'dot', innerSizeMm: 4 }), 0, 'M')!;
  assert.equal(dot.dots.length, 1);
  near(dot.dots[0].r, 0.2);
  assert.deepEqual(notchMark(withNotch({ innerIcon: 'text' }), 0, 'M')!.labels.map((l) => l.text), ['1']);
});

test('a notch on a corner leans out along the middle of both edges', () => {
  const corner = { ...rectanglePanel('Frente', 20, 10, { x: 0, y: 0 }), notches: [{ edge: 0, t: 1, icon: 'dash' as const, heightMm: 10 }] };
  const [tick] = notchMark(corner, 0, 'M')!.segments;
  near(tick.x1, 20);
  near(tick.y1, 0);
  assert.ok(tick.x2 > 20 && tick.y2 < 0, 'out to the top right');
  near(distance({ x: tick.x1, y: tick.y1 }, { x: tick.x2, y: tick.y2 }), 1);
});

test('the notch is drawn on every size line, following its graded point', () => {
  const panel = { ...withNotch({ edge: 1, t: 0.5, icon: 'dash' }), grades: [null, { dx: 2, dy: 0 }, { dx: 2, dy: 0 }, null] };
  const doc = { ...emptyPatternDocument(), sizes: ['P', 'M', 'G'], baseSize: 1 };
  const layers = panelNotchLayers(panel, doc, false);
  assert.deepEqual(layers.map((l) => [l.sizeName, l.isBase]), [['M', true], ['P', false], ['G', false]]);
  assert.equal(layers[0].color, null);
  assert.ok(layers[1].color && layers[2].color);
  // The notch is in the middle of the right edge, which moves 2 cm per size.
  const xs = layers.map((l) => l.marks[0].segments[0].x1);
  near(xs[0], 20);
  near(xs[1], 18);
  near(xs[2], 22);
  assert.equal(panelNotchLayers(panel, doc, true).length, 1, 'hidden grades leave only the base size');
  assert.equal(panelNotchMarks(panel, doc, 2).length, 1);
});

test('a size layer writes its own size name with the Tamanho icon', () => {
  const panel = { ...withNotch({ icon: 'size' }), grades: [null, { dx: 1, dy: 0 }, { dx: 1, dy: 0 }, null] };
  const doc = { ...emptyPatternDocument(), sizes: ['P', 'M', 'G'], baseSize: 1 };
  assert.deepEqual(panelNotchLayers(panel, doc, false).map((l) => l.marks[0].labels[0].text), ['M', 'P', 'G']);
});

test('a corner notch marked on the 008 T-shirt is drawn on every size line, PP to GG', () => {
  const doc = tshirtDocument();
  const front = doc.panels[0];
  const gradedPoint = front.points.findIndex((_, index) => isPointGraded(front, index));
  assert.ok(gradedPoint >= 0, 'the example is graded');
  const panel = toggleNotchAtPoint(front, gradedPoint, defaultNotchStyle);
  const layers = panelNotchLayers(panel, doc, false);
  assert.equal(layers.length, doc.sizes.length);
  // The example already has notches of its own; the corner one is the last.
  const added = panel.notches.length - 1;
  assert.ok(layers.every((layer) => layer.marks.length === panel.notches.length), 'every notch is drawn in each size');
  const origins = layers.map((layer) => `${layer.marks[added].segments[0].x1.toFixed(2)},${layer.marks[added].segments[0].y1.toFixed(2)}`);
  assert.ok(new Set(origins).size > 1, 'the notch follows its graded corner, so the sizes differ');
});
