import {
  bbox,
  curveArcLengthCm,
  pointAndTangentAtCm,
  type DraftedPiece,
  type Pt,
} from "@/lib/draft/core";
import { draftPiecesCm } from "@/lib/draft/engine/facade";
import type { Translate } from "@/lib/i18n/translate";
import type { Pattern } from "@/lib/types";
import type { TechnicalFlat } from "./model";

function sampleSeam(
  piece: DraftedPiece,
  edge: [number, number],
  steps: number,
): Pt[] {
  const spans = piece.curvedSpans ?? [];
  const length = curveArcLengthCm(piece.outlineCm, spans, ...edge);
  return Array.from(
    { length: steps + 1 },
    (_, i) =>
      pointAndTangentAtCm(piece.outlineCm, spans, ...edge, (length * i) / steps)
        .point,
  );
}

/** Front/back sewing schematic. Sleeve pitch in the illustration is a projection, not a cutting outline. */
export function buildTshirtFlats(
  pattern: Pattern,
  t: Translate,
  labels: Translate,
) {
  const spec = pattern.spec;
  if (!spec || !pattern.sizeTable[pattern.baseSize])
    throw new Error("Missing T-shirt draft");
  const pieces = draftPiecesCm(spec, pattern.sizeTable[pattern.baseSize], t);
  const sleeve = pieces.find((piece) => piece.id === "sleeve")!;
  const sleeveLength = bbox(sleeve.outlineCm).h;
  const cuffWidth =
    curveArcLengthCm(sleeve.outlineCm, [], ...sleeve.seamEdges!.hem) / 2;
  const front = pieces.find((piece) => piece.id === "body-front")!;
  const back = pieces.find((piece) => piece.id === "body-back")!;
  const body = bbox(front.outlineCm);
  const scale = Math.min(238 / (body.w + sleeveLength * 2), 236 / body.h);
  const ribbed = pattern.pieces.some((piece) => piece.id === "collar");
  return { front: view(front, "front"), back: view(back, "back") };

  function view(piece: DraftedPiece, side: "front" | "back"): TechnicalFlat {
    const edges = piece.seamEdges!;
    const centerX = piece.outlineCm[piece.foldEdge![0]][0];
    const local = ([x, y]: Pt): Pt => [x - centerX, y];
    const neck = sampleSeam(piece, edges.necklineLeft, 8).map(local);
    const armhole = sampleSeam(piece, edges.armhole, 8).map(local);
    // Winding normalization may reverse edge direction. Trace both views
    // from center neck to shoulder, then shoulder to the underarm.
    if (Math.abs(neck[0][0]) > Math.abs(neck[neck.length - 1][0]))
      neck.reverse();
    if (armhole[0][1] > armhole[armhole.length - 1][1]) armhole.reverse();
    const shoulder = armhole[0];
    const underarm = armhole[armhole.length - 1];
    const hem = edges.hem
      .map((index) => local(piece.outlineCm[index % piece.outlineCm.length]))
      .reduce((left, right) => (left[0] < right[0] ? left : right));
    const outer: Pt = [
      Math.min(
        shoulder[0] - sleeveLength * 0.86,
        underarm[0] - cuffWidth * 0.51 - 1.5,
      ),
      shoulder[1] + sleeveLength * 0.51,
    ];
    const inner: Pt = [
      outer[0] + cuffWidth * 0.51,
      outer[1] + cuffWidth * 0.86,
    ];
    const mirror = ([x, y]: Pt): Pt => [-x, y];
    const around = (line: Pt[]) => [...line, ...line.map(mirror).reverse()];
    const sleeveHem: Pt[] = [
      [outer[0] + 0.85, outer[1] - 0.5],
      [inner[0] + 0.85, inner[1] - 0.5],
    ];
    const marks: Pt[][] = [
      around([...neck, shoulder, outer, inner, underarm, hem]),
      armhole,
      armhole.map(mirror),
      sleeveHem,
      sleeveHem.map(mirror),
      [
        [hem[0] + 0.1, hem[1] - 1],
        [-hem[0] - 0.1, hem[1] - 1],
      ],
    ];
    if (ribbed) {
      const band = neck.map(([x, y], i): Pt => [x - i / 8, y + 1.5 - i / 16]);
      marks.push([...band.slice().reverse(), ...band.slice(1).map(mirror)]);
    }
    const onSheet = ([x, y]: Pt) => ({
      x: Math.round(150 + x * scale),
      y: Math.round(29 + y * scale),
    });
    const calls = [
      {
        point: [neck[0][0], neck[0][1] + 4] as Pt,
        label: labels(`flatDetail.${side}Neck`),
      },
      { point: armhole[4], label: labels("flatDetail.armhole") },
      { point: sleeveHem[0], label: labels("flatDetail.sleeveHem") },
      { point: [0, hem[1] - 1] as Pt, label: labels("flatDetail.bodyHem") },
    ];
    return {
      lines: marks.map((line) => line.map(onSheet)),
      callouts: calls.map(({ point, label }) => ({ ...onSheet(point), label })),
    };
  }
}
