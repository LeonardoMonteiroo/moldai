import { describe, it, expect, beforeAll } from "vitest";
import { writeFileSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { draftPiecesCm } from "./engine/facade";
import { MOLDAI_CAPABILITY, checkEngineSupport } from "./engine/capability";
import { bbox, catmullRomSegments, curveArcLengthCm } from "./core";
import type { DraftedPiece, Pt } from "./core";
import { SIZE_TABLE_MALE } from "@/lib/measurements";
import { t } from "@/lib/i18n/test-translate";
import type { GarmentSpec } from "@/lib/types";
import benchmark from "@/docs/reference/tshirt-benchmark/measurements.json";

// tshirt-fit-calibration (TSHIRT-06/07): drafts the tshirt archetype across
// the benchmark's own graded sizes and reports each piece's real geometry
// against docs/reference/tshirt-benchmark/measurements.json. The original
// spec's explicit decision was to report every delta, never pass/fail on
// one (see spec.md's Assumptions & Out of Scope). #242 narrows that for
// specific, well-understood MoldAI deltas only -- see the "gated
// deltas (#242)" describe block below for the tolerances and their
// rationale. Other deltas are informational.

type PieceMetrics = {
  perimeterCm: number;
  areaCm2: number;
  rectilinearPerimeterCm: number;
  curvePerimeterCm: number;
  widthCm: number;
  heightCm: number;
};

const METRIC_KEYS: (keyof PieceMetrics)[] = [
  "perimeterCm",
  "areaCm2",
  "rectilinearPerimeterCm",
  "curvePerimeterCm",
  "widthCm",
  "heightCm",
];

// Local cubic-Bézier point sampler mirroring core.ts's own private
// bezierPoint (not exported) -- the well-known De Casteljau cubic formula,
// not a reimplementation of anything the curved-span DETECTION logic above
// already does (that part is reused via the exported catmullRomSegments).
function bezierPointAt(p0: Pt, c1: Pt, c2: Pt, p3: Pt, u: number): Pt {
  const mt = 1 - u;
  const a = mt * mt * mt,
    b = 3 * mt * mt * u,
    c = 3 * mt * u * u,
    d = u * u * u;
  return [
    a * p0[0] + b * c1[0] + c * c2[0] + d * p3[0],
    a * p0[1] + b * c1[1] + c * c2[1] + d * p3[1],
  ];
}

// Dense polygon (straight edges verbatim, curved edges sampled) for a real
// shoelace-area measurement -- reuses the exported catmullRomSegments for
// the curve-detection/control-point math, only adding the point sampling.
function flattenOutline(
  pts: Pt[],
  curvedSpans: [number, number][],
  samplesPerEdge = 16,
): Pt[] {
  const { start, segs } = catmullRomSegments(pts, curvedSpans);
  const out: Pt[] = [start];
  let prev = start;
  for (const seg of segs) {
    if (seg.kind === "line") {
      out.push(seg.to);
      prev = seg.to;
    } else {
      for (let s = 1; s <= samplesPerEdge; s++) {
        out.push(
          bezierPointAt(prev, seg.c1, seg.c2, seg.to, s / samplesPerEdge),
        );
      }
      prev = seg.to;
    }
  }
  return out;
}

function shoelaceArea(pts: Pt[]): number {
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    sum += x1 * y2 - x2 * y1;
  }
  return Math.abs(sum / 2);
}

function measurePiece(piece: DraftedPiece): PieceMetrics {
  const pts = piece.outlineCm;
  const spans = piece.curvedSpans ?? [];
  const perimeterCm = curveArcLengthCm(pts, spans, 0, pts.length);
  const curvePerimeterCm = spans.reduce(
    (sum, [a, b]) => sum + curveArcLengthCm(pts, spans, a, b),
    0,
  );
  const { w: widthCm, h: heightCm } = bbox(pts);
  return {
    perimeterCm,
    areaCm2: shoelaceArea(flattenOutline(pts, spans)),
    rectilinearPerimeterCm: perimeterCm - curvePerimeterCm,
    curvePerimeterCm,
    widthCm,
    heightCm,
  };
}

const GRADE = ["P", "M", "G", "GG"] as const;
const pieceIds = {
  back: "body-back",
  front: "body-front",
  sleeve: "sleeve",
  collarBand: "collar",
};
const BENCHMARK_PIECES = ["back", "front", "sleeve", "collarBand"] as const;
type BenchmarkPiece = (typeof BENCHMARK_PIECES)[number];

// #242: gate the comparable deltas above -- the ones docs/decisions/
// drafting.md and .specs/features/tshirt-fit-calibration/spec.md already
// document as a real, understood shape (not measurement noise) -- so a
// FURTHER regression on top of the already-known gap gets caught, without
// this test asserting the known gap itself is correct (fixing it is
// explicitly out of scope here; see docs/decisions/drafting.md's own
// "not part of this decision, tracked separately" note on TSHIRT_BASE_
// EASE_CM). Gated against "moldai" only -- freesewing's own heightCm/
// curvePerimeterCm are already documented above and in docs/decisions/
// drafting.md as representation-dependent and not comparable across
// engines, so gating them here would assert a property this same file's
// own report explicitly disclaims.
//
// Tolerances are round percentages of the benchmark's own figure, tiered
// by how well-corroborated that figure is, not derived from today's
// specific delta:
//
// - PANEL_HEIGHT_TOLERANCE_PCT (front/back heightCm): the tightest tier.
//   segment-measurements.md's own cross-check table independently
//   confirms this exact figure at size M (58.01cm read off the drawing
//   vs. 58.007cm in measurements.json) to within 0.003cm -- the single
//   most trustworthy dimension in the whole reference alongside the
//   sleeve cap curve below. 15% leaves headroom for the body-measurement-
//   basis uncertainty the feature spec's own Assumptions table already
//   flagged as open ("nothing in the benchmark states the original
//   drafter's assumed input body measurements" -- spec.md), which this
//   delta partly reflects (it shrinks from P to GG, the signature of a
//   per-size grading-rate mismatch against SIZE_TABLE_MALE, not a fixed
//   formula bug).
// The sleeve comparison is informational. Its benchmark height spans the
// entire reference piece (47.33 cm at M), including the hem. It is not the
// cap height or a target for the short sleeve in the MoldAI size chart.
// - BACK_ARMHOLE_CURVE_TOLERANCE_PCT (back panel curvePerimeterCm, i.e.
//   the armhole + neckline curve length): the loosest tier. docs/
//   decisions/drafting.md's own analysis already names this delta's shape
//   precisely -- "constant to 0.06cm across all four sizes... the
//   signature of a fixed-length curve rather than a graded armhole error,
//   and points at the back neckline" -- a known, separately-tracked root
//   cause, not something this test can or should fix.
//
// #282 landed since these were first chosen: TSHIRT_BASE_EASE_CM (a flat
// cm figure solved backwards from this same benchmark, per docs/decisions/
// drafting.md) is now TSHIRT_BASE_EASE_PCT = 18, a percentage of bust
// converging from FreeSewing's own Teagan and the hand-drafting "loose
// tee" band instead. A male-M tshirt now drafts a 118 cm finished bust,
// not 155.9 cm -- correct per that same doc's "our drafter should read
// FARTHER from the benchmark's contested widthCm, not closer" corollary,
// but it also shrinks the armhole depth and cap height the sleeve/back
// deltas measure against, widening both relative to the benchmark's own
// (uncalibrated) figure. Re-derived against the real post-#282 deltas
// (`comparison-report.md`, worst graded size in parens): back
// curvePerimeterCm 31.4%-33.7% (P).
// Panel height is unaffected (bust ease has no bearing on panel height)
// and stays comfortably inside its original 15%.
const PANEL_HEIGHT_TOLERANCE_PCT = 0.15;
const BACK_ARMHOLE_CURVE_TOLERANCE_PCT = 0.4;

function relativeDelta(ours: number, bench: number): number {
  return Math.abs(ours - bench) / bench;
}

function tshirtSpec(): GarmentSpec {
  return {
    type: "tshirt",
    gender: "male",
    measurementOverrides: {},
    style: {},
  };
}

interface ReportRow {
  engine: typeof MOLDAI_CAPABILITY.id;
  piece: BenchmarkPiece;
  size: (typeof GRADE)[number];
  ours: PieceMetrics;
  benchmark: PieceMetrics;
}

let rows: ReportRow[] = [];
let reportPath: string;

beforeAll(() => {
  reportPath = fileURLToPath(
    new URL(
      "../../docs/reference/tshirt-benchmark/comparison-report.md",
      import.meta.url,
    ),
  );
  rows = [];

  const capability = MOLDAI_CAPABILITY;
  const engineId = capability.id;
  const gaps = checkEngineSupport(capability, tshirtSpec(), SIZE_TABLE_MALE.M);
  const blocking = gaps.find(
    (g) => g.kind === "type" || g.kind === "measurements",
  );
  expect(blocking).toBeUndefined();

  for (const size of GRADE) {
    const pieces = draftPiecesCm(tshirtSpec(), SIZE_TABLE_MALE[size], t);
    for (const benchPiece of BENCHMARK_PIECES) {
      const pieceId = pieceIds[benchPiece];
      const piece = pieces.find((p) => p.id === pieceId);
      if (!piece) throw new Error(`Missing Moldai piece ${pieceId} at ${size}`);
      const ours = measurePiece(piece);
      const benchmarkMetrics = (
        benchmark.pieces as Record<
          string,
          { sizes: Record<string, PieceMetrics> }
        >
      )[benchPiece].sizes[size];
      rows.push({
        engine: engineId,
        piece: benchPiece,
        size,
        ours,
        benchmark: benchmarkMetrics,
      });
    }
  }

  const lines: string[] = [
    "# T-shirt drafter vs. benchmark comparison",
    "",
    "Auto-generated by `lib/draft/tshirtBenchmark.test.ts` -- regenerated on every",
    "test run, never hand-edited. No numeric delta here is a pass/fail gate; see",
    "the feature spec's Assumptions for why.",
    "",
    "Moldai results against the reference garment. Area and perimeter are orientation-independent.",
    "",
    "Note on `collarBand` rows: this app drafts the band as a horizontal strip",
    "(widthCm = strip length, heightCm = band height); the benchmark's own export",
    "draws it rotated 90 degrees (widthCm = band height, heightCm = strip length).",
    "A rectangle's own orientation is arbitrary, so widthCm/heightCm read as swapped",
    "there -- compare perimeterCm/areaCm2 instead, which are orientation-invariant.",
    "",
    "| Engine | Piece | Size | Metric | Ours | Benchmark | Delta |",
    "| ------ | ----- | ---- | ------ | ---- | --------- | ----- |",
  ];
  for (const row of rows) {
    for (const key of METRIC_KEYS) {
      const ours = row.ours[key];
      const bench = row.benchmark[key];
      const delta = ours - bench;
      lines.push(
        `| ${row.engine} | ${row.piece} | ${row.size} | ${key} | ${ours.toFixed(2)} | ${bench.toFixed(2)} | ${delta >= 0 ? "+" : ""}${delta.toFixed(2)} |`,
      );
    }
  }
  writeFileSync(reportPath, lines.join("\n") + "\n");
});

describe("tshirt benchmark comparison", () => {
  it("measures all four pieces in each of four sizes", () => {
    expect(rows).toHaveLength(GRADE.length * BENCHMARK_PIECES.length);
  });

  it("every row carries all 6 metrics for both ours and the benchmark", () => {
    for (const row of rows) {
      for (const key of METRIC_KEYS) {
        expect(typeof row.ours[key]).toBe("number");
        expect(Number.isFinite(row.ours[key])).toBe(true);
        expect(typeof row.benchmark[key]).toBe("number");
      }
    }
  });

  it("writes a checked-in report covering every engine x size x piece x metric row", () => {
    const content = readReport();
    for (const row of rows) {
      expect(content).toContain(
        `| ${row.engine} | ${row.piece} | ${row.size} |`,
      );
    }
    // 2 header/separator lines + one row per (engine x size x piece) * 6 metrics
    const tableLines = content
      .split("\n")
      .filter(
        (l) =>
          l.startsWith("| ") &&
          !l.startsWith("| Engine |") &&
          !l.startsWith("| ---") &&
          !l.startsWith("| ------"),
      );
    expect(tableLines.length).toBe(rows.length * METRIC_KEYS.length);
  });

  it("the report's 'ours' figures match what measurePiece independently computed for the same draft (round-trip, not a threshold)", () => {
    const content = readReport();
    const size = "M";
    const engine = MOLDAI_CAPABILITY.id;
    const spec = tshirtSpec();
    const pieces = draftPiecesCm(spec, SIZE_TABLE_MALE[size], t);
    const front = pieces.find((p) => p.id === pieceIds.front)!;
    const metrics = measurePiece(front);
    const line = content
      .split("\n")
      .find((l) =>
        l.startsWith(`| ${engine} | front | ${size} | perimeterCm |`),
      );
    expect(line).toBeDefined();
    const oursCell = line!.split("|")[5].trim();
    expect(Number(oursCell)).toBeCloseTo(metrics.perimeterCm, 1);
  });

  function readReport(): string {
    return readFileSync(reportPath, "utf8");
  }
});

// Table-driven so a future fourth gate (or a tolerance re-check after
// #282/#284 lands, per the note above) is one row, not a copy-pasted
// `it` block.
const GATES: {
  label: string;
  pieces: BenchmarkPiece[];
  metric: keyof PieceMetrics;
  tolerancePct: number;
}[] = [
  {
    label: "back panel's armhole/neckline curve length (curvePerimeterCm)",
    pieces: ["back"],
    metric: "curvePerimeterCm",
    tolerancePct: BACK_ARMHOLE_CURVE_TOLERANCE_PCT,
  },
  {
    label: "front/back panel height (heightCm)",
    pieces: ["front", "back"],
    metric: "heightCm",
    tolerancePct: PANEL_HEIGHT_TOLERANCE_PCT,
  },
];

describe("gated T-shirt dimensions", () => {
  it.each(GRADE)(
    "uses the chart's shoulder-to-hem length for the short sleeve in %s",
    (size) => {
      const row = SIZE_TABLE_MALE[size];
      const sleeve = draftPiecesCm(tshirtSpec(), row, t).find(
        (piece) => piece.id === "sleeve",
      )!;
      expect(measurePiece(sleeve).heightCm).toBeCloseTo(
        row.shortSleeveLength,
        3,
      );
    },
  );
  it.each(GATES)(
    "$label stays within tolerance of the benchmark at every graded size",
    ({ pieces, metric, tolerancePct }) => {
      const matched = rows.filter(
        (r) => r.engine === "moldai" && pieces.includes(r.piece),
      );
      // Guards against a future change making moldai skipped/unmapped here
      // silently turning this into a vacuous pass (see PIECE_IDS_BY_ENGINE
      // and the skip path in beforeAll above).
      expect(matched.length).toBe(GRADE.length * pieces.length);
      for (const row of matched) {
        const pct = relativeDelta(row.ours[metric], row.benchmark[metric]);
        expect(
          pct,
          `${row.piece} ${metric} at size ${row.size}: ours=${row.ours[metric]} benchmark=${row.benchmark[metric]}`,
        ).toBeLessThanOrEqual(tolerancePct);
      }
    },
  );
});
