// Double click detection for the table, done by hand (timing + distance) instead of trusting the browser.
// Why: a `pointerdown` event reports `detail` 0 (only `click`/`mousedown` carry the click count), and the
// element under the pointer can be re-rendered between the two clicks, so `event.detail` cannot be
// relied on to tell the first press of a double click from the second. Plain functions, no Angular.
import { type Vec, distance } from './pattern-geometry';

/** Two presses further apart in time than this (ms) are two single clicks. */
export const doubleClickWindowMs = 350;
/** Two presses further apart than this (screen pixels) are two single clicks. */
export const doubleClickReachPx = 6;

/** The last press, kept to compare with the next one. */
export interface ClickRecord {
  timeMs: number;
  screen: Vec;
  /** Click count given to that press: 1 or 2. */
  clicks: number;
}

export interface ClickPress {
  timeMs: number;
  screen: Vec;
  /** The browser's own count (`event.detail`); 0 or 1 when it does not count, used only as a fallback. */
  detail: number;
}

/**
 * The click count of `press` (1 = single, 2 = double) and the record to compare the next press with.
 * A press right after a single click, close in time and place, is the second click; the press after
 * a double click starts a new count, so every pair of clicks is one double click.
 */
export function countClick(previous: ClickRecord | null, press: ClickPress): { clicks: number; record: ClickRecord } {
  const followsFirstClick =
    previous !== null &&
    previous.clicks === 1 &&
    press.timeMs - previous.timeMs >= 0 &&
    press.timeMs - previous.timeMs <= doubleClickWindowMs &&
    distance(previous.screen, press.screen) <= doubleClickReachPx;
  const clicks = Math.max(followsFirstClick ? 2 : 1, press.detail);
  return { clicks, record: { timeMs: press.timeMs, screen: press.screen, clicks } };
}
