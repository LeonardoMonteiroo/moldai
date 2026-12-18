import assert from 'node:assert/strict';
import { test } from 'node:test';
import { emptyPatternDocument, normalizeDocument, rectanglePanel } from './pattern-model';
import { deletePoint, insertPoint, movePoint, removeNotch, setCurve } from './pattern-operations';
import { saveSeamLink, seamLinkDraft, seamLinkReport } from './pattern-seam-links';
import { defaultNotchStyle, withNotchStyle } from './tool-notch';

function fixture() {
  const armhole = { ...rectanglePanel('Cava', 20, 8, { x: 0, y: 0 }), notches: [{ edge: 0, t: 0.5 }] };
  const sleeve = { ...rectanglePanel('Manga', 21, 8, { x: 30, y: 0 }), notches: [{ edge: 0, t: 0.5 }] };
  const doc = { ...emptyPatternDocument(), panels: [armhole, sleeve], sizes: ['P', 'M', 'G'], baseSize: 1 };
  return {
    doc,
    armhole: { panel: armhole, start: 0, end: 1, direction: 1 as const },
    sleeve: { panel: sleeve, start: 1, end: 0, direction: -1 as const },
  };
}

function withLink() {
  const { doc, armhole, sleeve } = fixture();
  const linked = saveSeamLink(doc, armhole, sleeve)!;
  const [link] = linked.seamLinks!;
  const expected = { ...link, easeMm: [5, 5] };
  return { doc: { ...linked, seamLinks: [expected] }, link: expected };
}

test('checks the signed sleeve excess from paired starts at every size and reports grading differences', () => {
  const { doc, link } = withLink();
  const [armhole, sleeve] = doc.panels;
  sleeve.gradeOffsets[1][2] = { dx: 0.8, dy: 0 };
  const report = seamLinkReport(doc, link);
  assert.equal(report.issue, null);
  assert.deepEqual(report.rows.map((row) => [row.name, row.ok]), [['P', true], ['M', true], ['G', false]]);
  assert.deepEqual(report.rows[1].intervals.map((interval) => interval.actualMm), [5, 5]);
  const shorterSleeve = { ...doc, panels: [armhole, movePoint(sleeve, 1, { x: 19, y: 0 })] };
  assert.equal(seamLinkReport(shorterSleeve, link).rows[1].total.residualMm, -20);
});

test('detects a displaced notch even when both total lengths meet the plan', () => {
  const { doc, link } = withLink();
  const [armhole, sleeve] = doc.panels;
  const changed = { ...sleeve, notches: [{ ...sleeve.notches[0], t: 0.6 }] };
  const row = seamLinkReport({ ...doc, panels: [armhole, changed] }, link).rows[1];
  assert.equal(row.total.ok, true);
  assert.equal(row.ok, false);
  assert.deepEqual(row.intervals.map((interval) => interval.ok), [false, false]);
});

test('survives serialization, a curved edge split and restyling, and flags removed marks or endpoints', () => {
  const { doc, link } = withLink();
  const reloaded = normalizeDocument(JSON.parse(JSON.stringify(doc)));
  const [armhole, sleeve] = reloaded.panels;
  assert.deepEqual(reloaded.seamLinks, [link]);
  const bent = setCurve(armhole, 0, { x: 10, y: -5 });
  const split = insertPoint(bent, 0, 0.25, doc.baseSize);
  split.notches[0] = withNotchStyle(split.notches[0], { ...defaultNotchStyle, icon: 'fused' });
  const splitDoc = { ...reloaded, panels: [split, sleeve] };
  const measured = seamLinkReport(splitDoc, link);
  assert.equal(measured.issue, null);
  assert.ok(measured.rows[1].total.armholeMm > 200);
  assert.ok(Math.abs(measured.rows[1].total.armholeMm - seamLinkReport({ ...doc, panels: [bent, sleeve] }, link).rows[1].total.armholeMm) < 0.1);
  assert.match(seamLinkReport({ ...doc, panels: [removeNotch(split, 0), sleeve] }, link).issue!, /piques/);
  assert.match(seamLinkReport({ ...doc, panels: [deletePoint(split, 0), sleeve] }, link).issue!, /extremo/);
});

test('pairs piques along sewing direction and refuses unmatched marks', () => {
  const { doc, armhole, sleeve } = fixture();
  armhole.panel.notches.push({ edge: 0, t: 0.8 });
  assert.ok(seamLinkDraft(armhole, sleeve).issue);
  assert.equal(saveSeamLink(doc, armhole, sleeve), null);
  sleeve.panel.notches.push({ edge: 0, t: 0.2 });
  assert.deepEqual(seamLinkDraft(armhole, sleeve), { armholeMarks: [0, 1], sleeveMarks: [0, 1], issue: null });
  const otherDirection = { ...sleeve, start: 0, end: 1, direction: 1 as const };
  assert.deepEqual(seamLinkDraft(armhole, otherDirection).sleeveMarks, [1, 0]);
});
