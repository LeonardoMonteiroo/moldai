import { expect, it } from "vitest";
import { lengthCandidate } from "./length";
import { validateFormSpec } from "../ai/formSpec";

const panel = {
  key: "0",
  widthCm: 56,
  heightCm: 70,
  seamBoundsCm: { width: 54, height: 68 },
};
const labels = {
  "0": { label: "skirtFront" },
  "1": { label: "skirtBack" },
} as const;

it("requires named panels, sewing lines and agreeing lengths", () => {
  expect(lengthCandidate([panel], {})).toBeUndefined();
  expect(
    lengthCandidate([{ ...panel, seamBoundsCm: undefined }], labels),
  ).toBeUndefined();
  expect(
    lengthCandidate(
      [panel, { ...panel, key: "1", seamBoundsCm: { width: 54, height: 72 } }],
      labels,
    ),
  ).toBeUndefined();
});

it("limits confirmed numeric fields to the matching imported garment and valid range", () => {
  const choice = lengthCandidate([panel], { "0": { label: "trouserBack" } });
  expect(validateFormSpec(choice?.spec, true)?.style).toEqual({
    trouserLengthCm: 68,
  });
  expect(validateFormSpec(choice?.spec)?.style).toEqual({});
  expect(
    validateFormSpec(
      { type: "skirt", style: { skirtLengthCm: 400, trouserLengthCm: 68 } },
      true,
    )?.style,
  ).toEqual({});
});
