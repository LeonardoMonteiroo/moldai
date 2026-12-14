import { STYLE_LIMITS } from "../draft/vocabulary";
import type { GarmentSpec } from "../types";
import type { DetectedPiece } from "./pieces";
import type { PieceLabel } from "./types";

// A bounding box alone cannot tell us whether a panel is upright or a
// curved hem represents its length. Offer this only for explicit confirmation.
export function lengthCandidate(
  pieces: DetectedPiece[],
  labels: Record<string, { label: PieceLabel }>,
) {
  let spec: GarmentSpec | undefined;
  let length: number | undefined;
  for (const piece of pieces) {
    const label = labels[piece.key]?.label;
    if (!label || label === "waistband") continue;
    const type =
      label === "skirtFront" || label === "skirtBack"
        ? "skirt"
        : label === "trouserFront" || label === "trouserBack"
          ? "trousers"
          : null;
    if (!type || !piece.seamBoundsCm) return;
    const field = type === "skirt" ? "skirtLengthCm" : "trouserLengthCm";
    const { min, max } = STYLE_LIMITS[field];
    const cm = Math.round(piece.seamBoundsCm.height * 10) / 10;
    if (!Number.isFinite(cm) || cm < min || cm > max) return;
    if (spec && (spec.type !== type || length !== cm)) return;
    length = cm;
    spec = { type, style: { [field]: cm }, measurementOverrides: {} };
  }
  if (spec && length) return { spec, length };
}
