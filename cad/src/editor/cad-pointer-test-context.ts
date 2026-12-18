// A stand-in for the pointer controller in tests (no browser, no Angular component): just enough of
// CadPointerContext for the tool modules cad-pointer-notch|dart|extend|perimeter|align.ts. It keeps the
// document, records every commit, and lets a test play the "switch tool / Escape" discarders.
import { signal } from '@angular/core';
import type { Vec } from './pattern-geometry';
import type { PatternDocument } from './pattern-model';
import type { CadGesturePreview } from './cad-gesture-preview';
import type { CadPointerContext, CadPointerDown, CadHit } from './cad-pointer-context';
import type { ControlPointRef } from './tool-align-pick';

/** The signals of the options panels these tools read; defaults are the editor's own. */
export function fakeToolSettings() {
  return {
    notchIcon: signal<'dash' | 't' | 'continuous' | 'fused' | 'arrow' | 'text' | 'size' | 'u'>('dash'),
    notchHeightMm: signal(6),
    notchInnerIcon: signal<'cross' | 'dot' | 'text' | 'none'>('cross'),
    notchInnerSizeMm: signal(10),
    dartWidthCm: signal(2),
    dartDepthCm: signal(10),
    dartOpensPanel: signal(true),
    perimeterLengthCm: signal(0),
    alignDirection: signal<'horizontal' | 'vertical'>('horizontal'),
    alignPicks: signal<ControlPointRef[]>([]),
  };
}

export function fakePointerContext(initial: PatternDocument) {
  let doc = initial;
  const commits: PatternDocument[] = [];
  const previews: (CadGesturePreview | null)[] = [];
  let discarders: (() => void)[] = [];
  const cursor = signal<Vec | null>(null);
  const state = {
    doc: () => doc,
    commit: (next: PatternDocument) => {
      if (next === doc) return;
      commits.push(next);
      doc = next;
    },
    selection: signal<{ kind: string } & Record<string, unknown>>({ kind: 'none' }),
    settings: fakeToolSettings(),
    view: () => ({ scale: 10, x: 0, y: 0 }),
  };
  const ctx = {
    state,
    picks: { point: null, edge: null },
    cursor,
    showPreview: (preview: CadGesturePreview | null) => previews.push(preview),
    discardOnToolChange: (forget: () => void) => discarders.push(forget),
  } as unknown as CadPointerContext;
  return {
    ctx,
    state,
    commits,
    cursor,
    /** The preview shown last (null when it was cleared or never shown). */
    lastPreview: () => previews[previews.length - 1] ?? null,
    /** Plays "switch tool" or Escape: runs and forgets what the tool asked to discard. */
    discard: () => {
      const run = discarders;
      discarders = [];
      run.forEach((forget) => forget());
    },
    doc: () => doc,
  };
}

/** A press at `world` (table cm) on `hit`; `clicks` is 2 for a double click. */
export function pressAt(world: Vec, hit: CadHit = { kind: 'empty' }, clicks = 1): CadPointerDown {
  return { screen: { x: world.x * 10, y: world.y * 10 }, world, hit, clicks };
}
