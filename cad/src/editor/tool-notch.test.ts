// Run with `npm test`. Marcar Pique: a double click on an outline marks, changes or removes a notch;
// "Reaplicar em todos os piques" gives every notch the chosen icons.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { type PatternDocument, emptyPatternDocument, rectanglePanel } from './pattern-model';
import { type NotchStyle, defaultNotchHeightMm, defaultNotchStyle, notchStyleFromSettings, notchesAtPoint, reapplyNotchStyle, toggleNotchAtPoint } from './tool-notch';
import { CadToolSettings } from './cad-tool-settings';
import { countClick } from './cad-double-click';
import { downNotchGestureTool } from './cad-pointer-notch';
import { fakePointerContext, pressAt } from './cad-pointer-test-context';

const dash: NotchStyle = { icon: 'dash', heightMm: 6, innerIcon: null, innerSizeMm: 3 };
const arrow: NotchStyle = { icon: 'arrow', heightMm: 8, innerIcon: 'cross', innerSizeMm: 4 };

// 20 x 10 at (5, 5): point 1 is the top-right corner, (25, 5) on the table.
const panelDoc = (): PatternDocument => ({ ...emptyPatternDocument(), panels: [rectanglePanel('Frente', 20, 10, { x: 5, y: 5 })] });
const panelId = (doc: PatternDocument) => doc.panels[0].id;

test('toggling at a point with no notch marks one on the edge that ends there, with the chosen icon', () => {
  const panel = toggleNotchAtPoint(rectanglePanel('Frente', 20, 10, { x: 0, y: 0 }), 1, arrow);
  assert.equal(panel.notches.length, 1);
  assert.deepEqual(panel.notches[0], { edge: 0, t: 1, icon: 'arrow', heightMm: 8, innerSizeMm: 4, innerIcon: 'cross' });
  // Point 0 closes the polygon: the edge that ends there is the last one.
  assert.deepEqual(toggleNotchAtPoint(rectanglePanel('Frente', 20, 10, { x: 0, y: 0 }), 0, dash).notches[0].edge, 3);
});

test('a notch with another icon takes the chosen icon; with the same icon it is removed', () => {
  const base = rectanglePanel('Frente', 20, 10, { x: 0, y: 0 });
  const withArrow = toggleNotchAtPoint(base, 1, arrow);
  const changed = toggleNotchAtPoint(withArrow, 1, dash);
  assert.equal(changed.notches.length, 1);
  assert.equal(changed.notches[0].icon, 'dash');
  assert.equal(changed.notches[0].innerIcon, undefined);
  const removed = toggleNotchAtPoint(changed, 1, dash);
  assert.equal(removed.notches.length, 0);
});

test('a notch saved without icons counts as a dash, so the dash removes it', () => {
  const base = { ...rectanglePanel('Frente', 20, 10, { x: 0, y: 0 }), notches: [{ edge: 3, t: 1 }] };
  assert.deepEqual(notchesAtPoint(base, 0), [0]);
  assert.equal(toggleNotchAtPoint(base, 0, dash).notches.length, 0);
  assert.equal(toggleNotchAtPoint(base, 0, arrow).notches[0].icon, 'arrow');
});

test('Reaplicar gives every notch of every unlocked panel the chosen icons and heights', () => {
  const first = { ...rectanglePanel('A', 20, 10, { x: 0, y: 0 }), notches: [{ edge: 0, t: 0.5 }, { edge: 1, t: 0.25, icon: 'u' as const, heightMm: 12 }] };
  const locked = { ...rectanglePanel('B', 5, 5, { x: 30, y: 0 }), notches: [{ edge: 0, t: 0.5 }], locked: true };
  const doc = { ...emptyPatternDocument(), panels: [first, locked] };
  const next = reapplyNotchStyle(doc, arrow);
  assert.ok(next.panels[0].notches.every((n) => n.icon === 'arrow' && n.heightMm === 8 && n.innerIcon === 'cross' && n.innerSizeMm === 4));
  assert.deepEqual(next.panels[0].notches.map((n) => [n.edge, n.t]), [[0, 0.5], [1, 0.25]]);
  assert.equal(next.panels[1], locked, 'a locked panel is not edited');
  assert.equal(reapplyNotchStyle(emptyPatternDocument(), arrow).panels.length, 0);
});

// ---- The gesture on the table ----

test('a double click on a control point marks a notch with the icon from the options', () => {
  const run = fakePointerContext(panelDoc());
  run.state.settings.notchIcon.set('t');
  run.state.settings.notchHeightMm.set(9);
  const id = panelId(run.doc());
  downNotchGestureTool(run.ctx, pressAt({ x: 25, y: 5 }, { kind: 'point', panelId: id, index: 1 }, 2));
  const notches = run.doc().panels[0].notches;
  assert.equal(notches.length, 1);
  assert.equal(notches[0].icon, 't');
  assert.equal(notches[0].heightMm, 9);
  assert.equal(defaultNotchHeightMm, 6);
});

test('two real presses on a corner (browser detail 0 both times) mark the notch through the double click counter', () => {
  const run = fakePointerContext(panelDoc());
  const hit = { kind: 'point' as const, panelId: panelId(run.doc()), index: 1 };
  const screen = { x: 250, y: 50 };
  const first = countClick(null, { timeMs: 1000, screen, detail: 0 });
  downNotchGestureTool(run.ctx, pressAt({ x: 25, y: 5 }, hit, first.clicks));
  assert.equal(run.doc().panels[0].notches.length, 0, 'the first press only selects');
  const second = countClick(first.record, { timeMs: 1180, screen, detail: 0 });
  downNotchGestureTool(run.ctx, pressAt({ x: 25, y: 5 }, hit, second.clicks));
  assert.equal(run.doc().panels[0].notches.length, 1);
});

test('the defaults are the original: Traço 6 mm and Cruz 10 mm, and a first notch carries them', () => {
  const run = fakePointerContext(panelDoc());
  assert.deepEqual(notchStyleFromSettings(new CadToolSettings()), defaultNotchStyle);
  assert.deepEqual(defaultNotchStyle, { icon: 'dash', heightMm: 6, innerIcon: 'cross', innerSizeMm: 10 });
  // The test context starts with the same defaults: a corner double click carries them onto the notch.
  downNotchGestureTool(run.ctx, pressAt({ x: 5, y: 5 }, { kind: 'point', panelId: panelId(run.doc()), index: 0 }, 2));
  assert.deepEqual(run.doc().panels[0].notches[0], { edge: 3, t: 1, icon: 'dash', heightMm: 6, innerSizeMm: 10, innerIcon: 'cross' });
});

test('a single click only selects: no notch yet', () => {
  const run = fakePointerContext(panelDoc());
  downNotchGestureTool(run.ctx, pressAt({ x: 25, y: 5 }, { kind: 'point', panelId: panelId(run.doc()), index: 1 }, 1));
  assert.equal(run.commits.length, 0);
});

test('a double click on a straight edge marks a notch without adding a control point', () => {
  const run = fakePointerContext(panelDoc());
  downNotchGestureTool(run.ctx, pressAt({ x: 15, y: 5 }, { kind: 'edge', panelId: panelId(run.doc()), index: 0 }, 2));
  assert.equal(run.commits.length, 1);
  const [panel] = run.doc().panels;
  assert.equal(panel.points.length, 4);
  assert.equal(panel.notches[0].edge, 0);
  assert.equal(panel.notches[0].t, 0.5);
});

test('a double click on a curve uses the curve position and its notch can be removed', () => {
  const doc = panelDoc();
  const [panel] = doc.panels;
  panel.curves[0] = { x: 4, y: -8 };
  const run = fakePointerContext(doc);
  const world = { x: 12, y: 1 };
  downNotchGestureTool(run.ctx, pressAt(world, { kind: 'edge', panelId: panel.id, index: 0 }, 2));
  assert.equal(run.doc().panels[0].notches[0].t, 0.5);
  assert.deepEqual(run.doc().panels[0].curves, panel.curves);
  downNotchGestureTool(run.ctx, pressAt(world, { kind: 'notch', panelId: panel.id, index: 0 }, 2));
  assert.equal(run.doc().panels[0].notches.length, 0);
});

test('a double click near a control point marks it even when the canvas reported no point shape', () => {
  const run = fakePointerContext(panelDoc());
  downNotchGestureTool(run.ctx, pressAt({ x: 25.3, y: 5.2 }, { kind: 'panel', panelId: panelId(run.doc()) }, 2));
  assert.equal(run.doc().panels[0].notches.length, 1);
});

test('double click on a point whose notch has another icon changes it; again with the same icon removes it', () => {
  const run = fakePointerContext(panelDoc());
  const id = panelId(run.doc());
  const hit = { kind: 'point' as const, panelId: id, index: 1 };
  run.state.settings.notchIcon.set('arrow');
  downNotchGestureTool(run.ctx, pressAt({ x: 25, y: 5 }, hit, 2));
  assert.equal(run.doc().panels[0].notches[0].icon, 'arrow');
  run.state.settings.notchIcon.set('dash');
  downNotchGestureTool(run.ctx, pressAt({ x: 25, y: 5 }, hit, 2));
  assert.equal(run.doc().panels[0].notches.length, 1);
  assert.equal(run.doc().panels[0].notches[0].icon, 'dash');
  downNotchGestureTool(run.ctx, pressAt({ x: 25, y: 5 }, hit, 2));
  assert.equal(run.doc().panels[0].notches.length, 0);
});

test('a locked panel gets no notch', () => {
  const doc = panelDoc();
  doc.panels[0] = { ...doc.panels[0], locked: true };
  const run = fakePointerContext(doc);
  downNotchGestureTool(run.ctx, pressAt({ x: 25, y: 5 }, { kind: 'point', panelId: doc.panels[0].id, index: 1 }, 2));
  assert.equal(run.commits.length, 0);
});
