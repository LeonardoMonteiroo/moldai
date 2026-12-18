import { describe, it, expect } from "vitest";
import type { GarmentSpec } from "@/lib/types";
import { buildSpecParams, STYLE_VALUE_CATALOG } from "./specParams";
import {
  MOLDAI_CAPABILITY,
  STYLE_ENUM_FIELDS,
} from "@/lib/draft/engine/capability";

function spec(overrides: Partial<GarmentSpec> = {}): GarmentSpec {
  return {
    type: "blouse",
    gender: "female",
    measurementOverrides: {},
    style: {},
    ...overrides,
  };
}

describe("buildSpecParams (#332)", () => {
  it("lists only the style fields the spec actually carries", () => {
    const params = buildSpecParams(
      spec({ style: { neckline: "V", darts: true } }),
    );
    expect(params.map((p) => p.field)).toEqual(["neckline", "darts"]);
  });

  // #353: every drafter emits its own rows.seamAllowance detail row on every
  // piece (body.ts/skirt.ts/trousers.ts), so listing it here printed the same
  // number twice on one sheet -- the very duplication #332 removed the
  // chipSeamAllowance chip to avoid, missed one copy deeper.
  it("omits seamAllowanceCm, which the piece cards below already state", () => {
    const params = buildSpecParams(
      spec({ style: { neckline: "V", seamAllowanceCm: 1.5 } }),
    );
    expect(params.map((p) => p.field)).toEqual(["neckline"]);
  });

  // #353: garment.ts drafts a cuff only when hasPlacketOpening holds, so a
  // short-sleeved blouse carrying cuff: "straight" is cut with no punho --
  // and #332 listed the punho anyway.
  it("omits a cuff that a short sleeve means was never drafted", () => {
    const shortSleeve = buildSpecParams(
      spec({ style: { sleeve: "short", cuff: "straight" } }),
    );
    expect(shortSleeve.map((p) => p.field)).toEqual(["sleeve"]);

    const longSleeve = buildSpecParams(
      spec({ style: { sleeve: "long", cuff: "straight" } }),
    );
    expect(longSleeve.map((p) => p.field)).toEqual(["sleeve", "cuff"]);
  });

  // #333: the same declared coupling for pleats -- skirt.ts's circle/gore/
  // half-circle branch never reads them.
  it("omits pleats a circle skirt means were never drafted", () => {
    const circle = buildSpecParams(
      spec({ type: "skirt", style: { skirt: "circle", pleats: "box" } }),
      "moldai",
    );
    expect(circle.map((p) => p.field)).toEqual(["skirt"]);

    const aLine = buildSpecParams(
      spec({ type: "skirt", style: { skirt: "a-line", pleats: "box" } }),
      "moldai",
    );
    expect(aLine.map((p) => p.field)).toEqual(["skirt", "pleats"]);
  });

  it("returns nothing for a spec whose style is still empty", () => {
    expect(buildSpecParams(spec())).toEqual([]);
  });

  // The order is the engine's own declaration order, never a second ordering
  // table -- the lib/draft/formFields.ts precedent.
  it("follows the engine's declared field order, not the spec object's key order", () => {
    const declared = MOLDAI_CAPABILITY.styleFieldsByType.blouse;
    const params = buildSpecParams(
      spec({
        style: {
          // Deliberately written in an order that disagrees with the
          // capability map's.
          collar: "band",
          fit: "loose",
          neckline: "round",
          sleeve: "long",
        },
      }),
    );
    const fields = params.map((p) => p.field);
    expect(fields).toEqual([...declared].filter((f) => fields.includes(f)));
    expect(fields).toEqual(["neckline", "sleeve", "fit", "collar"]);
  });

  // The per-TYPE filter; the cross-field one (#333's styleRequires) is
  // covered by the cuff and pleats cases above.
  it("omits a field the engine does not read for this garment type", () => {
    const params = buildSpecParams(
      // A skirt carries no `fit`: skirt.ts reads neither fit nor stretch
      // (SKIRT_WEARING_EASE_CM is a fixed constant), so MOLDAI_CAPABILITY
      // does not list it for a skirt.
      spec({ type: "skirt", style: { fit: "loose", skirt: "a-line" } }),
    );
    expect(params.map((p) => p.field)).toEqual(["skirt"]);
  });

  it("classifies each field as enum, cm or boolean", () => {
    const params = buildSpecParams(
      spec({
        style: {
          neckline: "round",
          necklineDepthCm: 3,
          darts: true,
        },
      }),
    );
    expect(params).toEqual([
      { field: "neckline", kind: "enum", value: "round" },
      { field: "necklineDepthCm", kind: "cm", value: 3 },
      { field: "darts", kind: "boolean", value: true },
    ]);
  });

  it("keeps a false boolean and a zero cm value -- only `undefined` means unset", () => {
    const params = buildSpecParams(
      spec({ style: { darts: false, armholeDeepenCm: 0 } }),
    );
    expect(params).toEqual([
      { field: "armholeDeepenCm", kind: "cm", value: 0 },
      { field: "darts", kind: "boolean", value: false },
    ]);
  });

  // validateSpec discards sleeveRefit and only "Corrigir manga" sets it: the
  // user never chose it, so it must never appear as a parameter they asked
  // for. It is excluded from CapabilityStyleField, so no engine lists it.
  it("never surfaces the internal sleeveRefit flag", () => {
    const params = buildSpecParams(
      spec({ style: { sleeveRefit: true, neckline: "straight" } }),
    );
    expect(params.map((p) => p.field)).toEqual(["neckline"]);
  });

  it("does not mutate the spec it was given", () => {
    const s = spec({ style: { neckline: "V" } });
    const before = JSON.stringify(s);
    buildSpecParams(s);
    expect(JSON.stringify(s)).toBe(before);
  });
});

describe("STYLE_VALUE_CATALOG (#332)", () => {
  it("names a catalog for every enum-valued style field, and only those", () => {
    expect(Object.keys(STYLE_VALUE_CATALOG).sort()).toEqual(
      [...STYLE_ENUM_FIELDS].sort(),
    );
  });
});
