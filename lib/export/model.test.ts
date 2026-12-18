import { describe, it, expect } from "vitest";
import {
  outlineSegments,
  buildExportModel,
  buildInternalLoop,
  type ExPt,
} from "./model";
import { flattenOutlineCm, TOL_CM } from "./dxf";
import { outlinePath, SCALE, signedAreaCm, type Pt } from "@/lib/draft/core";
import { hasSelfIntersection, fromXY } from "@/lib/draft/geometryPredicates";
import type { Pattern } from "@/lib/types";
import { SIZE_TABLE, SIZE_TABLE_MALE } from "@/lib/measurements";
import { t } from "@/lib/i18n/test-translate";
import { DECORATION_CASES } from "@/lib/draft/fixtures";
import { STYLE_LIMITS } from "@/lib/draft/garment";
import { draftPiecesCm } from "@/lib/draft/engine/facade";

describe("outlineSegments", () => {
  it("emits line on an edge outside a span and cubic inside a span", () => {
    const pts: Pt[] = [
      [0, 0],
      [10, 0],
      [10, 10],
      [0, 10],
    ];
    const { start, segs } = outlineSegments(pts, [[1, 2]]); // only edge 1->2 is curved
    expect(start).toEqual({ x: 0, y: 0 });
    expect(segs).toHaveLength(4); // one per edge (closed)
    expect(segs[0].kind).toBe("line");
    expect(segs[1].kind).toBe("cubic");
    expect(segs[2].kind).toBe("line");
    expect(segs[3].kind).toBe("line");
  });

  it("falls back to a line-only polyline when < 3 points", () => {
    const { segs } = outlineSegments([
      [0, 0],
      [5, 5],
    ]);
    expect(segs.every((s) => s.kind === "line")).toBe(true);
  });
});

// #86: outlinePath (lib/draft/core.ts, feeds the on-screen canvas) and
// outlineSegments above (feeds every export format) now adapt the same
// shared lib/draft/core.ts#catmullRomSegments -- this is the "missing
// cross-path assertion" the issue asked for: the same drafted piece's px
// canvas outline and its cm export outline must describe the same curve.
// They aren't bit-identical (outlinePath rounds its input points through
// PX() before computing tangents; outlineSegments uses exact cm), so the
// assertion is a bounded tolerance, not equality -- see the module doc on
// outlineSegments and CLAUDE.md's note that this divergence pre-dates the
// refactor and is deliberately preserved, not eliminated.
describe("outlinePath / outlineSegments cross-path parity (#86)", () => {
  it("outlinePath's C control points equal outlineSegments' * SCALE within PX() rounding, across the drafting matrix", () => {
    let cubicCount = 0;
    for (const [, spec] of DECORATION_CASES) {
      const base = spec.gender === "male" ? SIZE_TABLE_MALE.M : SIZE_TABLE.M;
      const pieces = draftPiecesCm(spec, base, t);
      for (const dp of pieces) {
        const spans = dp.curvedSpans ?? [];
        if (spans.length === 0) continue;
        const path = outlinePath(dp.outlineCm, spans) as {
          kind: "path";
          d: string;
        };
        const { segs } = outlineSegments(dp.outlineCm, spans);
        const cubicsFromSegments = segs.filter((s) => s.kind === "cubic") as {
          kind: "cubic";
          c1: ExPt;
          c2: ExPt;
        }[];
        const cubicsFromPath = [
          ...path.d.matchAll(
            /C([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+) [-\d.]+ [-\d.]+/g,
          ),
        ].map((m) => m.slice(1, 5).map(Number));
        expect(cubicsFromPath).toHaveLength(cubicsFromSegments.length);
        cubicsFromPath.forEach(([c1x, c1y, c2x, c2y], i) => {
          const c = cubicsFromSegments[i];
          // PX() rounds each input coordinate to the nearest 0.1px (0.025cm)
          // before the tangent formula runs, so the two control points
          // differ by at most a small multiple of that rounding -- measured
          // across the full matrix, well under 0.15px.
          expect(c1x).toBeGreaterThan(c.c1.x * SCALE - 0.15);
          expect(c1x).toBeLessThan(c.c1.x * SCALE + 0.15);
          expect(c1y).toBeGreaterThan(c.c1.y * SCALE - 0.15);
          expect(c1y).toBeLessThan(c.c1.y * SCALE + 0.15);
          expect(c2x).toBeGreaterThan(c.c2.x * SCALE - 0.15);
          expect(c2x).toBeLessThan(c.c2.x * SCALE + 0.15);
          expect(c2y).toBeGreaterThan(c.c2.y * SCALE - 0.15);
          expect(c2y).toBeLessThan(c.c2.y * SCALE + 0.15);
          cubicCount++;
        });
      }
    }
    // Sanity: the matrix actually exercises curved spans (necklines,
    // armholes, sleeve caps) -- otherwise the loop above would pass vacuously.
    expect(cubicCount).toBeGreaterThan(0);
  });
});

function fakePattern(): Pattern {
  return {
    id: "p1",
    name: "Camiseta Teste",
    version: 1,
    baseSize: "M",
    unit: "cm",
    sizes: ["PP", "P", "M", "G", "GG"],
    sizesApplied: ["G"],
    sizesPending: [],
    sizeTable: { M: SIZE_TABLE.M, G: SIZE_TABLE.G },
    pieces: [
      {
        id: "x",
        name: "x",
        qty: 1,
        outline: { kind: "polygon", points: "0,0" },
        label: { x: 0, y: 0 },
        detailRows: [],
      },
    ],
    spec: {
      type: "tshirt",
      gender: "male",
      measurementOverrides: {},
      style: { seamAllowanceCm: 1.5 },
    },
  };
}

describe("buildExportModel", () => {
  it("builds a model in cm with positioned pieces and an annotated seam allowance", () => {
    const m = buildExportModel(fakePattern(), t);
    expect(m.unit).toBe("cm");
    expect(m.size).toBe("M");
    expect(m.seamAllowanceCm).toBe(1.5);
    expect(m.sheetWidthCm).toBeGreaterThan(0);
    expect(m.sheetHeightCm).toBeGreaterThan(0);
    expect(m.pieces.length).toBeGreaterThanOrEqual(2);
    // Shelf packing: no piece goes outside the sheet…
    for (const p of m.pieces) {
      expect(p.originCm.x).toBeGreaterThanOrEqual(0);
      expect(p.originCm.y).toBeGreaterThanOrEqual(0);
      expect(p.originCm.x + p.widthCm).toBeLessThanOrEqual(
        m.sheetWidthCm + 1e-6,
      );
      expect(p.originCm.y + p.heightCm).toBeLessThanOrEqual(
        m.sheetHeightCm + 1e-6,
      );
    }
    // …and two pieces never overlap (disjoint rectangles).
    for (let i = 0; i < m.pieces.length; i++) {
      for (let j = i + 1; j < m.pieces.length; j++) {
        const a = m.pieces[i];
        const b = m.pieces[j];
        const disjoint =
          a.originCm.x + a.widthCm <= b.originCm.x + 1e-6 ||
          b.originCm.x + b.widthCm <= a.originCm.x + 1e-6 ||
          a.originCm.y + a.heightCm <= b.originCm.y + 1e-6 ||
          b.originCm.y + b.heightCm <= a.originCm.y + 1e-6;
        expect(disjoint).toBe(true);
      }
    }
    // The sheet should be much less extreme than a single row (aspect < ~4:1).
    const aspect =
      Math.max(m.sheetWidthCm, m.sheetHeightCm) /
      Math.min(m.sheetWidthCm, m.sheetHeightCm);
    expect(aspect).toBeLessThan(4);
    // closed outline starts at start and has one segment per edge
    const f = m.pieces[0];
    expect(f.widthCm).toBeGreaterThan(0);
    expect(f.outline.segs.length).toBeGreaterThanOrEqual(3);
  });

  it("uses the default 1 seam allowance when style.seamAllowanceCm is absent", () => {
    const pat = fakePattern();
    pat.spec!.style = {};
    expect(buildExportModel(pat, t).seamAllowanceCm).toBe(1);
  });

  // #59: export can now redraft from a graduated size, not only the base --
  // buildExportModel is the layer that actually re-drafts.
  describe("size selection (#59)", () => {
    it("defaults to the base size when none is given", () => {
      expect(buildExportModel(fakePattern(), t).size).toBe("M");
    });

    it("redrafts from the requested size's own measurements", () => {
      const base = buildExportModel(fakePattern(), t);
      const graded = buildExportModel(fakePattern(), t, "G");
      expect(graded.size).toBe("G");
      // SIZE_TABLE.G's bust is real cm larger than SIZE_TABLE.M's -- the
      // redraft produces a wider front piece, not just a relabeled model.
      expect(graded.pieces[0].widthCm).not.toBeCloseTo(
        base.pieces[0].widthCm,
        3,
      );
    });

    it("falls back to the base size for a size missing from sizeTable, rather than throwing", () => {
      const model = buildExportModel(fakePattern(), t, "not-a-real-size");
      expect(model.size).toBe("M");
      expect(model).toEqual(buildExportModel(fakePattern(), t));
    });
  });

  // #249: an explicit style.skirtLengthCm used to freeze every graded size
  // at one identical hem -- buildExportModel is the "graded layered PDF"
  // money path #249's own issue reported (toPdfLayered redrafts one
  // ExportModel per size). Fixed via lib/draft/core.ts's gradedLengthCm,
  // threaded through here as buildExportModel's own `referenceMeasurements`
  // (the pattern's frozen base-size row).
  describe("skirt length grading across sizes (#249)", () => {
    function skirtPattern(): Pattern {
      const base = fakePattern();
      return {
        ...base,
        sizeTable: { M: SIZE_TABLE.M, GG: SIZE_TABLE.GG },
        sizes: ["M", "GG"],
        sizesApplied: ["GG"],
        spec: {
          type: "skirt",
          gender: "female",
          measurementOverrides: {},
          style: { skirt: "straight", skirtLengthCm: 70 },
        },
      };
    }

    it("redrafts a graded size's skirt hem in the same ratio the chart's own skirtLength grades, not identical to the base", () => {
      const base = buildExportModel(skirtPattern(), t, "M");
      const graded = buildExportModel(skirtPattern(), t, "GG");
      const baseSkirt = base.pieces.find((p) => p.id === "skirt")!;
      const gradedSkirt = graded.pieces.find((p) => p.id === "skirt")!;
      expect(gradedSkirt.heightCm).not.toBeCloseTo(baseSkirt.heightCm, 1);
      expect(gradedSkirt.heightCm / baseSkirt.heightCm).toBeCloseTo(
        SIZE_TABLE.GG.skirtLength / SIZE_TABLE.M.skirtLength,
        2,
      );
    });
  });

  // #326: the same "graded layered PDF" money path, for trousers -- an
  // explicit or defaulted style.trouserLengthCm now grades the same way,
  // against each row's own waistToFloor instead of skirtLength.
  describe("trouser length grading across sizes (#326)", () => {
    function trousersPattern(): Pattern {
      const base = fakePattern();
      return {
        ...base,
        sizeTable: { M: SIZE_TABLE.M, GG: SIZE_TABLE.GG },
        sizes: ["M", "GG"],
        sizesApplied: ["GG"],
        spec: {
          type: "trousers",
          gender: "female",
          measurementOverrides: {},
          style: { trouserLengthCm: 95 },
        },
      };
    }

    it("redrafts a graded size's trouser length in the same ratio the chart's own waistToFloor grades, not identical to the base", () => {
      const base = buildExportModel(trousersPattern(), t, "M");
      const graded = buildExportModel(trousersPattern(), t, "GG");
      const baseFront = base.pieces.find((p) => p.id === "trouser-front")!;
      const gradedFront = graded.pieces.find((p) => p.id === "trouser-front")!;
      expect(gradedFront.heightCm).not.toBeCloseTo(baseFront.heightCm, 1);
      expect(gradedFront.heightCm / baseFront.heightCm).toBeCloseTo(
        SIZE_TABLE.GG.waistToFloor / SIZE_TABLE.M.waistToFloor,
        2,
      );
    });
  });

  // #126: the fold edge, resolved from DraftedPiece.foldEdge through the same
  // local (bbox-shifted) coordinates as grainline/dart.
  describe("fold edge (#126)", () => {
    it("carries the catalog's fold label", () => {
      expect(buildExportModel(fakePattern(), t).foldLabel).toBe("foldLabel");
    });

    it("a body piece's fold endpoints land on its own local outline (0..width, 0..height)", () => {
      const model = buildExportModel(fakePattern(), t);
      const front = model.pieces.find((p) => p.id === "body-front");
      expect(front?.fold).toBeDefined();
      const [a, b] = front!.fold!;
      for (const pt of [a, b]) {
        expect(pt.x).toBeGreaterThanOrEqual(-1e-6);
        expect(pt.x).toBeLessThanOrEqual(front!.widthCm + 1e-6);
        expect(pt.y).toBeGreaterThanOrEqual(-1e-6);
        expect(pt.y).toBeLessThanOrEqual(front!.heightCm + 1e-6);
      }
      // the fold runs vertically down the piece's own centre (its axis of
      // symmetry), not diagonally or horizontally
      expect(Math.abs(a.x - b.x)).toBeLessThan(1e-6);
      expect(Math.abs(a.y - b.y)).toBeGreaterThan(1);
    });
  });

  // #124: notches, resolved from DraftedPiece.notches through the same local
  // (bbox-shifted) coordinates as grainline/dart/fold.
  describe("notches (#124)", () => {
    it("carries a body piece's notches into local outline coordinates", () => {
      const model = buildExportModel(fakePattern(), t);
      const front = model.pieces.find((p) => p.id === "body-front");
      expect(front?.notches?.length).toBeGreaterThan(0);
      for (const n of front!.notches!) {
        for (const pt of [n.outer, n.inner]) {
          expect(pt.x).toBeGreaterThanOrEqual(-1e-6);
          expect(pt.x).toBeLessThanOrEqual(front!.widthCm + 1e-6);
          expect(pt.y).toBeGreaterThanOrEqual(-1e-6);
          expect(pt.y).toBeLessThanOrEqual(front!.heightCm + 1e-6);
        }
      }
    });

    it("each notch's inner point sits exactly NOTCH_DEPTH_CM[type] from its outer point", () => {
      const model = buildExportModel(fakePattern(), t);
      const front = model.pieces.find((p) => p.id === "body-front")!;
      const depthOf = { single: 0.3, double: 0.6, triple: 0.9 } as const;
      for (const n of front.notches!) {
        const d = Math.hypot(n.inner.x - n.outer.x, n.inner.y - n.outer.y);
        expect(d).toBeCloseTo(depthOf[n.type], 6);
      }
    });
  });

  // #127: a dart's own fold line and drill hole(s), through the same local
  // (bbox-shifted) frame as darts/grainline/fold/notches above.
  describe("internals (#127)", () => {
    function fittedPattern(): Pattern {
      return {
        id: "p1",
        name: "Teste",
        version: 1,
        baseSize: "M",
        unit: "cm",
        sizes: ["M"],
        sizesApplied: [],
        sizesPending: [],
        sizeTable: { M: SIZE_TABLE.M },
        pieces: [],
        spec: {
          type: "blouse",
          gender: "female",
          measurementOverrides: {},
          style: { neckline: "round", sleeve: "short", darts: true },
        },
      };
    }

    it("carries a fitted panel's dart fold lines and drill holes into local outline coordinates", () => {
      const model = buildExportModel(fittedPattern(), t);
      const front = model.pieces.find((p) => p.id === "body-front")!;
      expect(front.darts?.length).toBe(2);
      expect(front.internalFoldLines?.length).toBe(2); // one per dart
      // a fisheye (non-dress) dart has two free apexes, so 2 darts x 2 = 4.
      expect(front.drillHoles?.length).toBe(4);
      for (const [a, b] of front.internalFoldLines!) {
        for (const pt of [a, b]) {
          expect(pt.x).toBeGreaterThanOrEqual(-1e-6);
          expect(pt.x).toBeLessThanOrEqual(front.widthCm + 1e-6);
          expect(pt.y).toBeGreaterThanOrEqual(-1e-6);
          expect(pt.y).toBeLessThanOrEqual(front.heightCm + 1e-6);
        }
      }
      for (const hole of front.drillHoles!) {
        expect(hole.at.x).toBeGreaterThanOrEqual(-1e-6);
        expect(hole.at.x).toBeLessThanOrEqual(front.widthCm + 1e-6);
        expect(hole.at.y).toBeGreaterThanOrEqual(-1e-6);
        expect(hole.at.y).toBeLessThanOrEqual(front.heightCm + 1e-6);
        expect(hole.rCm).toBeCloseTo(0.15, 6);
      }
    });

    it("exports the ribbing fold without adding dart marks to the T-shirt", () => {
      const model = buildExportModel(fakePattern(), t); // tshirt: darts forced false
      for (const piece of model.pieces) {
        if (piece.id === "collar")
          expect(piece.internalFoldLines).toHaveLength(1);
        else expect(piece.internalFoldLines).toBeUndefined();
        expect(piece.drillHoles).toBeUndefined();
      }
    });
  });

  // #244: the reserved "pleat" InternalCm kind's first real emitter --
  // proves its own placement/stitch line reaches the export model (not just
  // the reused foldLine channel, already covered above).
  describe("pleats (#244)", () => {
    function pleatedSkirtPattern(): Pattern {
      return {
        id: "p1",
        name: "Teste",
        version: 1,
        baseSize: "M",
        unit: "cm",
        sizes: ["M"],
        sizesApplied: [],
        sizesPending: [],
        sizeTable: { M: SIZE_TABLE.M },
        pieces: [],
        spec: {
          type: "skirt",
          gender: "female",
          measurementOverrides: {},
          style: { skirt: "straight", pleats: "box" },
        },
      };
    }

    it("carries the pleat's own placement lines into local outline coordinates, alongside its press fold", () => {
      const model = buildExportModel(pleatedSkirtPattern(), t);
      const skirt = model.pieces.find((p) => p.id === "skirt")!;
      expect(skirt.pleats?.length).toBe(2); // one per side
      expect(skirt.internalFoldLines?.length).toBe(2); // the press fold, reused
      for (const line of skirt.pleats!) {
        expect(line.length).toBeGreaterThanOrEqual(2);
        for (const pt of line) {
          expect(pt.x).toBeGreaterThanOrEqual(-1e-6);
          expect(pt.x).toBeLessThanOrEqual(skirt.widthCm + 1e-6);
          expect(pt.y).toBeGreaterThanOrEqual(-1e-6);
          expect(pt.y).toBeLessThanOrEqual(skirt.heightCm + 1e-6);
        }
      }
    });

    it("an unpleated skirt carries neither pleats nor internalFoldLines", () => {
      const p = pleatedSkirtPattern();
      p.spec!.style.pleats = "none";
      const model = buildExportModel(p, t);
      const skirt = model.pieces.find((p) => p.id === "skirt")!;
      expect(skirt.pleats).toBeUndefined();
      expect(skirt.internalFoldLines).toBeUndefined();
    });
  });

  // #344: the reserved "styleLine" InternalCm kind's first real emitter --
  // proves the sleeve's own placket-opening cut line reaches the export
  // model, in the same local outline coordinates as every other internal
  // mark.
  describe("styleLines (#344)", () => {
    function longSleeveCuffPattern(): Pattern {
      return {
        id: "p1",
        name: "Teste",
        version: 1,
        baseSize: "M",
        unit: "cm",
        sizes: ["M"],
        sizesApplied: [],
        sizesPending: [],
        sizeTable: { M: SIZE_TABLE.M },
        pieces: [],
        spec: {
          type: "blouse",
          gender: "female",
          measurementOverrides: {},
          style: { sleeve: "long", cuff: "straight" },
        },
      };
    }

    it("carries the sleeve's own placket-opening cut line into local outline coordinates", () => {
      const model = buildExportModel(longSleeveCuffPattern(), t);
      const sleeve = model.pieces.find((p) => p.id === "sleeve")!;
      expect(sleeve.styleLines?.length).toBe(1);
      for (const line of sleeve.styleLines!) {
        expect(line.length).toBeGreaterThanOrEqual(2);
        for (const pt of line) {
          expect(pt.x).toBeGreaterThanOrEqual(-1e-6);
          expect(pt.x).toBeLessThanOrEqual(sleeve.widthCm + 1e-6);
          expect(pt.y).toBeGreaterThanOrEqual(-1e-6);
          expect(pt.y).toBeLessThanOrEqual(sleeve.heightCm + 1e-6);
        }
      }
    });

    it("a short sleeve (or no cuff) carries no styleLines", () => {
      const p = longSleeveCuffPattern();
      p.spec!.style.cuff = "none";
      const model = buildExportModel(p, t);
      const sleeve = model.pieces.find((p) => p.id === "sleeve")!;
      expect(sleeve.styleLines).toBeUndefined();
    });
  });

  // #123: turns the seam-allowance annotation into a real cut-line outline,
  // offset outward from the net `outline` -- verified against the actual
  // drafting matrix (lib/draft/fixtures.ts's DECORATION_CASES, the same set
  // garment.test.ts's containment/fold-edge invariants use), not just a
  // hand-built square.
  describe("cut line (#123)", () => {
    function patternFor(spec: Pattern["spec"]): Pattern {
      const gender = spec?.gender;
      const m = gender === "male" ? SIZE_TABLE_MALE.M : SIZE_TABLE.M;
      return {
        id: "p1",
        name: "Teste",
        version: 1,
        baseSize: "M",
        unit: "cm",
        sizes: ["M"],
        sizesApplied: [],
        sizesPending: [],
        sizeTable: { M: m },
        pieces: [],
        spec,
      };
    }

    // #330: shoelaceArea/cross/segmentsIntersect/hasSelfIntersection used to
    // be re-derived here; they now come from lib/draft/core.ts's
    // signedAreaCm and lib/draft/geometryPredicates.ts's hasSelfIntersection
    // (fromXY adapts this suite's ExPt points into that module's Pt tuples).
    function shoelaceArea(pts: ExPt[]): number {
      return Math.abs(signedAreaCm(fromXY(pts)));
    }

    function perimeter(pts: ExPt[]): number {
      let len = 0;
      const n = pts.length;
      for (let i = 0; i < n; i++) {
        const a = pts[i],
          b = pts[(i + 1) % n];
        len += Math.hypot(b.x - a.x, b.y - a.y);
      }
      return len;
    }

    for (const [name, spec] of DECORATION_CASES) {
      it(`${name}: cut line is larger than, and never self-intersects, the net line`, () => {
        const model = buildExportModel(patternFor(spec), t);
        for (const piece of model.pieces) {
          const net = flattenOutlineCm(piece.outline, TOL_CM);
          const cut = flattenOutlineCm(piece.cutOutline, TOL_CM);
          expect(hasSelfIntersection(fromXY(cut))).toBe(false);
          expect(shoelaceArea(cut)).toBeGreaterThan(shoelaceArea(net));
        }
      });

      // #123's `foldEdge` decision ("a fold edge gets 0cm") assumed the fold
      // named one literal boundary edge; every real drafter's fold is
      // instead a chord between a top-centre and bottom-centre vertex of an
      // already-whole, mirrored piece (see offset.ts's module comment), so
      // it never reduces the perimeter -- the full boundary always gets the
      // full allowance uniformly, which is why `expected` is bare
      // perimeter x allowance with no fold subtraction.
      it(`${name}: cut-line area growth is within 5% of perimeter x allowance (plus a small fixed corner floor)`, () => {
        const model = buildExportModel(patternFor(spec), t);
        const allowance = model.seamAllowanceCm!;
        for (const piece of model.pieces) {
          const net = flattenOutlineCm(piece.outline, TOL_CM);
          const cut = flattenOutlineCm(piece.cutOutline, TOL_CM);
          const expected = perimeter(net) * allowance;
          const grown = shoelaceArea(cut) - shoelaceArea(net);
          // A mitred (sharp-cornered) uniform offset legitimately grows a
          // convex polygon's area by MORE than perimeter x allowance alone
          // -- exactly allowance^2 per 90-degree corner for a plain
          // rectangle (grow a W x H rect by d on every side: new area =
          // (W+2d)(H+2d) = WH + perimeter*d + 4d^2). For a large,
          // curve-heavy body/skirt/sleeve piece that 4d^2 term is a
          // rounding error against the perimeter term, which is why 5%
          // alone covered every piece before #129/#130/#131. Those issues
          // add small, mostly-rectangular band pieces (collar/cuff/
          // placket/waistband) with only ~4 real corners and a short
          // perimeter, where the identical, geometrically-correct 4d^2
          // correction is a real few-cm^2 that a flat 5% relative bound
          // has no room for. The floor below is 1.5x that exact
          // 4-right-angle-corner formula (headroom for the gentler,
          // non-90-degree corners this suite's curved pieces also carry),
          // and it only matters when `expected` itself is small -- it
          // changes nothing for any piece where 5% already dominates.
          const cornerFloor = 6 * allowance * allowance;
          const tolerance = Math.max(0.05 * expected, cornerFloor);
          expect(Math.abs(grown - expected)).toBeLessThanOrEqual(tolerance);
        }
      });
    }

    // The shelf-packer only ever reserved room for each piece's *net*
    // bbox (`widthCm`/`heightCm`); the solid cut line is now the thing
    // that actually gets printed/plotted, and a mitred convex corner can
    // grow past a plain edge offset -- so the packer has to reserve each
    // piece's real cut-line bbox, not its net one, or two neighbours can
    // touch/overlap on the sheet. Run at the maximum allowance (the
    // worst case for corner growth) across the real drafting matrix.
    it("cut lines never overlap between pieces on the sheet, even at the maximum seam allowance", () => {
      for (const [, spec] of DECORATION_CASES) {
        const maxSpec = {
          ...spec,
          style: {
            ...spec.style,
            seamAllowanceCm: STYLE_LIMITS.seamAllowanceCm.max,
          },
        };
        const model = buildExportModel(patternFor(maxSpec), t);
        const boxes = model.pieces.map((piece) => {
          const cut = flattenOutlineCm(piece.cutOutline, TOL_CM);
          let minX = Infinity,
            minY = Infinity,
            maxX = -Infinity,
            maxY = -Infinity;
          for (const pt of cut) {
            const gx = piece.originCm.x + pt.x;
            const gy = piece.originCm.y + pt.y;
            minX = Math.min(minX, gx);
            maxX = Math.max(maxX, gx);
            minY = Math.min(minY, gy);
            maxY = Math.max(maxY, gy);
          }
          return { minX, minY, maxX, maxY };
        });
        for (let i = 0; i < boxes.length; i++) {
          for (let j = i + 1; j < boxes.length; j++) {
            const a = boxes[i],
              b = boxes[j];
            const disjoint =
              a.maxX <= b.minX + 1e-6 ||
              b.maxX <= a.minX + 1e-6 ||
              a.maxY <= b.minY + 1e-6 ||
              b.maxY <= a.minY + 1e-6;
            expect(disjoint).toBe(true);
          }
        }
      }
    });

    // #315: draftButtonStand (lib/draft/subpieces.ts) is the first real
    // internalLoopsCm emitter -- verifies the loop is reachable end-to-end
    // (drafted -> buildExportModel) off the real "blouse buttonstand"
    // DECORATION_CASES spec, not a hand-built fixture (unlike svg.test.ts's
    // own #243 fixture case, which only exercises the rendering mechanism).
    it("the button stand carries real buttonhole loops, and each loop's cut line shrinks inward", () => {
      const spec = DECORATION_CASES.find(
        ([name]) => name === "blouse buttonstand",
      )![1];
      const model = buildExportModel(patternFor(spec), t);
      const stand = model.pieces.find((p) => p.id === "button-stand")!;
      expect(stand.internalLoops?.length).toBeGreaterThan(0);
      for (const loop of stand.internalLoops!) {
        const net = flattenOutlineCm(loop.outline, TOL_CM);
        const cut = flattenOutlineCm(loop.cutOutline, TOL_CM);
        expect(hasSelfIntersection(fromXY(cut))).toBe(false);
        // A hole's own cut line shrinks INTO the opening (#243's "inward"
        // direction) -- the opposite of the outer boundary's own outward
        // growth asserted above.
        expect(shoelaceArea(cut)).toBeLessThan(shoelaceArea(net));
      }
    });

    // A fold ENDPOINT is a real outline vertex sitting exactly on the
    // piece's own axis of symmetry; by that symmetry, the curve's tangent
    // there is forced perpendicular to the fold, so its outward normal
    // already points *along* the fold -- offsetting it like any other
    // vertex keeps it on the fold line with no special-casing (see the
    // "no boundary edge is ever literally the fold" argument in offset.ts).
    it("keeps the offset of both symmetry-axis endpoints on the axis", () => {
      const model = buildExportModel(fakePattern(), t);
      const front = model.pieces.find((p) => p.id === "body-front")!;
      const cut = flattenOutlineCm(front.cutOutline, TOL_CM);
      const [neck, hem] = [...front.fold!].sort((a, b) => a.y - b.y);
      const onAxis = cut.filter((point) => Math.abs(point.x - neck.x) < 0.01);
      expect(onAxis).toHaveLength(2);
      for (const clearance of [
        neck.y - Math.min(...onAxis.map((point) => point.y)),
        Math.max(...onAxis.map((point) => point.y)) - hem.y,
      ]) {
        expect(clearance).toBeGreaterThanOrEqual(1.45);
        expect(clearance).toBeLessThanOrEqual(1.65);
      }
    });
  });
});

// #243: an internal loop's own net+cut pair, built the same way a piece's
// outer boundary is -- except its cut line has to SHRINK (offsetOutlineCm's
// `direction: "inward"`), the mirror of the outer boundary's own outward
// growth. buildExportModel itself always redrafts through a real registered
// engine (none of which emits a loop-bearing piece yet -- future work, not
// this issue's job, per #243's own acceptance criteria), so this exercises
// buildInternalLoop directly against a hand-built loop rather than routing
// a synthetic DraftedPiece through the whole drafting pipeline.
describe("buildInternalLoop (#243)", () => {
  const identityShift = (pt: Pt): Pt => pt;

  it("shrinks a square hole's cut line by the allowance, unlike the outer boundary's growth", () => {
    const loop = buildInternalLoop(
      {
        outlineCm: [
          [0, 0],
          [10, 0],
          [10, 10],
          [0, 10],
        ],
      },
      identityShift,
      1,
    );
    const cut = flattenOutlineCm(loop.cutOutline, TOL_CM);
    const xs = cut.map((p) => p.x);
    const ys = cut.map((p) => p.y);
    // shrunk inward by 1cm on every side -- an 8x8 square, not a 12x12 one.
    expect(Math.min(...xs)).toBeCloseTo(1, 6);
    expect(Math.max(...xs)).toBeCloseTo(9, 6);
    expect(Math.min(...ys)).toBeCloseTo(1, 6);
    expect(Math.max(...ys)).toBeCloseTo(9, 6);
  });

  it("the net outline is untouched -- only the cut line moves", () => {
    const loop = buildInternalLoop(
      {
        outlineCm: [
          [0, 0],
          [10, 0],
          [10, 10],
          [0, 10],
        ],
      },
      identityShift,
      1,
    );
    const net = flattenOutlineCm(loop.outline, TOL_CM);
    expect(net).toEqual([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
      { x: 0, y: 10 },
    ]);
  });

  it("applies the SAME shift as the piece's own outer outline (a non-identity origin)", () => {
    const shift = (pt: Pt): Pt => [pt[0] - 5, pt[1] - 5];
    const loop = buildInternalLoop(
      {
        outlineCm: [
          [5, 5],
          [15, 5],
          [15, 15],
          [5, 15],
        ],
      },
      shift,
      1,
    );
    const net = flattenOutlineCm(loop.outline, TOL_CM);
    expect(net).toEqual([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
      { x: 0, y: 10 },
    ]);
  });

  it("honours the loop's own curvedSpans, independent of the outer piece's", () => {
    const loop = buildInternalLoop(
      {
        outlineCm: [
          [10, 0],
          [0, 10],
          [0, 0],
        ],
        curvedSpans: [[0, 1]],
      },
      identityShift,
      0,
    );
    expect(loop.outline.segs.some((s) => s.kind === "cubic")).toBe(true);
  });
});
