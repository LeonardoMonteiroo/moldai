import type {
  GarmentSpec,
  GarmentStyle,
  GarmentType,
  Neckline,
  SleeveLength,
  SkirtSilhouette,
  CollarType,
  CuffType,
  WaistbandType,
  FrontClosureType,
  PleatType,
  FitClass,
  StretchClass,
} from "@/lib/types";
import type { Measurements } from "@/lib/measurements";
import { EXTENDED_MEASUREMENT_KEYS } from "@/lib/measurements";
import {
  NECKLINES,
  SLEEVES,
  SKIRTS,
  COLLARS,
  CUFFS,
  WAISTBANDS,
  FRONT_CLOSURES,
  PLEATS,
  FIT_CLASSES,
  STRETCH_CLASSES,
  STYLE_LIMITS,
} from "@/lib/draft/vocabulary";

// Shared by the form and AI without importing the geometry code.

export interface Range {
  min: number;
  max: number;
}

/**
 * A style field this engine reads for at least one garment type it
 * declares support for. Deliberately excludes `sleeveRefit`: it is
 * internal-only (validateSpec discards it; only "Corrigir manga" sets it),
 * never a capability the AI or a user can request, so it has no place in a
 * declared, AI-facing contract.
 */
export type CapabilityStyleField = Exclude<keyof GarmentStyle, "sleeveRefit">;

export interface StyleEnums {
  neckline: readonly Neckline[];
  sleeve: readonly SleeveLength[];
  skirt: readonly SkirtSilhouette[];
  collar: readonly CollarType[];
  cuff: readonly CuffType[];
  waistband: readonly WaistbandType[];
  frontClosure: readonly FrontClosureType[];
  fit: readonly FitClass[];
  stretch: readonly StretchClass[];
  pleats: readonly PleatType[];
}

// Declares NO style-enum support for any field -- the shape every engine's
// "this type is not in `types`" entry uses (TypeScript's Record requires a
// key for every GarmentType regardless), and also what a SUPPORTED type
// uses when it reads no enum-valued style field at all (moldai's own
// "hoodie" entry, since moldai's `types` doesn't include hoodie either --
// same empty answer for two different reasons, one shared shape).
const EMPTY_STYLE_ENUMS: StyleEnums = {
  neckline: [],
  sleeve: [],
  skirt: [],
  collar: [],
  cuff: [],
  waistband: [],
  frontClosure: [],
  fit: [],
  stretch: [],
  pleats: [],
};

export interface EngineCapability {
  id: "moldai";
  measurements: {
    required: readonly (keyof Measurements)[];
    optional: readonly (keyof Measurements)[];
  };
  types: readonly GarmentType[];
  styleEnumsByType: Record<GarmentType, StyleEnums>;
  styleLimits: Record<
    | "necklineDepthCm"
    | "skirtLengthCm"
    | "seamAllowanceCm"
    | "armholeDeepenCm"
    | "trouserLengthCm"
    | "riseCm",
    Range
  >;
  // Which style fields each supported GarmentType's drafters actually read.
  // Ground truth (derived from reading every drafter, not from what looks
  // plausible on a form): e.g. tshirt is the one knit archetype and reads
  // `stretch`, never `fit` -- wearingEaseCm (lib/draft/ease.ts) branches on
  // `knit` to read one or the other. Until #327, this DELIBERATELY disagreed
  // with lib/draft/formFields.ts's own FORM_STYLE_FIELDS-derived map in
  // three known, pre-existing places (tshirt/skirt/trousers each offered a
  // "fit" form control that no drafter read for that type, so a user's
  // explicit "solto"/"justo" choice there was charged and silently ignored)
  // -- #327 closed the divergence by removing those three cells from
  // formFields.ts's own table; formFields.test.ts's own
  // "agrees with MOLDAI_CAPABILITY.styleFieldsByType" case is what now pins
  // the two maps together so they cannot drift apart again.
  styleFieldsByType: Record<GarmentType, readonly CapabilityStyleField[]>;
  // #333: the cross-field half of styleFieldsByType -- "this field only
  // shapes anything when a sibling field holds one of these values". Optional
  // (an engine that couples nothing declares nothing), and seeded only with
  // couplings a drafter line actually enforces, never a plausible-looking one.
  styleRequires?: readonly StyleRequirement[];
}

/**
 * #333: `field` shapes the garment only while `requires.field` reads as one
 * of `requires.values`. `neutral` is `field`'s own "off" value -- setting it
 * never needs anything, so `cuff: "none"` on a short sleeve is not a gap.
 * `requires.absent` is what the drafter reads an UNSET `requires.field` as
 * (garment.ts/skirt.ts's own `pick(..., default)`), so an unset sleeve is
 * judged as the "none" it drafts as, not waved through.
 */
export interface StyleRequirement {
  field: CapabilityStyleField;
  neutral: string;
  requires: {
    field: CapabilityStyleField;
    values: readonly string[];
    absent: string;
  };
}

// Ground truth per drafter, verified by reading body.ts/sleeve.ts/skirt.ts/
// trousers.ts/subpieces.ts directly rather than inferred:
// - seamAllowanceCm is read by every archetype's own drafter (body.ts,
//   skirt.ts, trousers.ts) for its detail row; the geometry offset itself
//   happens at export time (lib/export/offset.ts), universally.
// - blouse/dress/tshirt (the three "isBody" archetypes) share neckline/
//   necklineDepthCm/sleeve/armholeDeepenCm/collar/cuff; frontClosure is
//   BLOUSE ONLY (body.ts gates it off dress's waist-join hem and tshirt's
//   knit branch); darts and fit are gated off tshirt (`!opts.knit`);
//   tshirt reads `stretch` instead of `fit` (ease.ts's wearingEaseCm).
// - dress additionally reads skirt/skirtLengthCm (its bodice-to-waist
//   panel plus an attached skirt panel, draftSkirt called the same way a
//   standalone skirt is).
// - skirt/trousers share waistband; skirt reads skirt/skirtLengthCm,
//   trousers reads trouserLengthCm. Neither reads fit/stretch: skirt.ts's
//   own SKIRT_WEARING_EASE_CM is a fixed constant, never style-driven.
// - #244: pleats is SKIRT ONLY, not dress -- draftSkirt reads it only when
//   isDressWaist is false (a dress's own skirt panel is joined directly to
//   the bodice hem at the natural waist, and widening that panel's waist
//   edge without widening the mated bodice hem too would reopen the
//   #134/#177 waist-mismatch class of bug). Also unread for both radial
//   silhouettes and by trousers (no equivalent insertion point).
// waistToFloor is a grading reference, not a chat override.
const MOLDAI_REQUIRED_MEASUREMENTS: readonly (keyof Measurements)[] = [
  "bust",
  "waist",
  "hip",
  "hipHeight",
  "backLength",
  "shoulder",
  "skirtLength",
  "shortSleeveLength",
  "longSleeveLength",
  "bicep",
  "bustPointHeight",
  "neckGirth",
  "bustSpan",
];

const MOLDAI_STYLE_ENUMS: StyleEnums = {
  neckline: NECKLINES,
  sleeve: SLEEVES,
  skirt: SKIRTS,
  collar: COLLARS,
  cuff: CUFFS,
  waistband: WAISTBANDS,
  frontClosure: FRONT_CLOSURES,
  fit: FIT_CLASSES,
  stretch: STRETCH_CLASSES,
  pleats: PLEATS,
};

// Recognize unsupported requests without offering them for drafting.
const MOLDAI_TYPES: readonly GarmentType[] = [
  "blouse",
  "dress",
  "skirt",
  "tshirt",
  "trousers",
];

export const MOLDAI_CAPABILITY: EngineCapability = {
  id: "moldai",
  measurements: {
    required: MOLDAI_REQUIRED_MEASUREMENTS,
    optional: EXTENDED_MEASUREMENT_KEYS,
  },
  types: MOLDAI_TYPES,
  styleEnumsByType: {
    blouse: MOLDAI_STYLE_ENUMS,
    dress: MOLDAI_STYLE_ENUMS,
    tshirt: MOLDAI_STYLE_ENUMS,
    skirt: MOLDAI_STYLE_ENUMS,
    trousers: MOLDAI_STYLE_ENUMS,
    hoodie: EMPTY_STYLE_ENUMS,
    coat: EMPTY_STYLE_ENUMS,
    shirt: EMPTY_STYLE_ENUMS,
  },
  styleLimits: STYLE_LIMITS,
  styleFieldsByType: {
    blouse: [
      "neckline",
      "necklineDepthCm",
      "sleeve",
      "armholeDeepenCm",
      "darts",
      "fit",
      "seamAllowanceCm",
      "collar",
      "cuff",
      "frontClosure",
    ],
    dress: [
      "neckline",
      "necklineDepthCm",
      "sleeve",
      "armholeDeepenCm",
      "darts",
      "fit",
      "seamAllowanceCm",
      "collar",
      "cuff",
      "skirt",
      "skirtLengthCm",
    ],
    tshirt: [
      "neckline",
      "necklineDepthCm",
      "sleeve",
      "armholeDeepenCm",
      "stretch",
      "seamAllowanceCm",
      "collar",
      "cuff",
    ],
    skirt: [
      "skirt",
      "skirtLengthCm",
      "waistband",
      "seamAllowanceCm",
      "pleats",
      "riseCm",
    ],
    trousers: ["trouserLengthCm", "waistband", "seamAllowanceCm", "riseCm"],
    hoodie: [],
    coat: [],
    shirt: [],
  },
  // #333: each entry cites the drafter line that makes it true.
  // - cuff: garment.ts drafts the cuff and its placket only when
  //   hasPlacketOpening (below) holds, i.e. a LONG sleeve; sleeve.ts drafts no
  //   sleeve at all for an unset one (`!style.sleeve`).
  // - pleats: skirt.ts's circle/gore/half-circle branch returns before
  //   `pleatType` is ever read, so only the two flat-panel silhouettes pleat;
  //   an unset silhouette drafts as "straight" (`style.skirt ?? "straight"`).
  styleRequires: [
    {
      field: "cuff",
      neutral: "none",
      requires: { field: "sleeve", values: ["long"], absent: "none" },
    },
    {
      field: "pleats",
      neutral: "none",
      requires: {
        field: "skirt",
        values: ["straight", "a-line"],
        absent: "straight",
      },
    },
  ],
};

export type EngineGap =
  | { kind: "type"; type: GarmentType }
  | { kind: "measurements"; missing: (keyof Measurements)[] }
  | { kind: "styleField"; field: CapabilityStyleField }
  | { kind: "styleValue"; field: CapabilityStyleField; value: string }
  | { kind: "styleLimit"; field: CapabilityStyleField; range: Range }
  | {
      kind: "styleRequires";
      field: CapabilityStyleField;
      requires: StyleRequirement["requires"];
    };

// #258: exported so lib/ai/prompt.ts's garmentReading instruction can name
// the same part vocabulary checkEngineSupport enumerates here, rather than a
// second hand-typed list that could silently drift from this one.
export const STYLE_ENUM_FIELDS = [
  "neckline",
  "sleeve",
  "skirt",
  "collar",
  "cuff",
  "waistband",
  "frontClosure",
  "fit",
  "stretch",
  "pleats",
] as const satisfies readonly CapabilityStyleField[];

// #332: exported alongside STYLE_ENUM_FIELDS so lib/draft/specParams.ts can
// tell a cm-valued style field from an enum-valued one without a second
// hand-typed list that could drift from the ranges checkEngineSupport
// actually enforces below.
export const STYLE_LIMIT_FIELDS = [
  "necklineDepthCm",
  "skirtLengthCm",
  "seamAllowanceCm",
  "armholeDeepenCm",
  "trouserLengthCm",
  "riseCm",
] as const satisfies readonly CapabilityStyleField[];

// #344/#353: true exactly when garment.ts's own cuff+placket branch fires --
// the SINGLE owner of the "long sleeve + straight cuff" condition, read by
// lib/draft/sleeve.ts (whether to cut the opening), garment.ts (whether to
// draft and pair the placket) and lib/draft/specParams.ts (whether a `cuff`
// the user set actually shaped anything), so the three can never drift into
// "the sleeve has an opening but nothing is paired to it" or the reverse.
//
// It lives HERE, in the leaf module, rather than in sleeve.ts where #344 first
// wrote it: a client component must be able to ask the question without
// pulling a drafter into its bundle. It stays the DRAFTERS' predicate; #333's
// MOLDAI_CAPABILITY.styleRequires "cuff" entry is the declared, reportable
// form of the same rule, and capability.test.ts pins the two to agree on
// every sleeve x cuff pair.
export function hasPlacketOpening(style: GarmentStyle): boolean {
  return style.sleeve === "long" && style.cuff === "straight";
}

/**
 * #333: the requirement `capability` declares for `field` that `style`
 * fails, or `undefined` when there is none (no requirement declared, the
 * field is unset or neutral, or its sibling holds an allowed value). The one
 * reading of `styleRequires`, shared by checkEngineSupport (which reports
 * it) and lib/draft/specParams.ts (which leaves the field off the
 * "Parâmetros" panel), so the two can never disagree about what shaped
 * nothing.
 */
export function unmetStyleRequirement(
  capability: EngineCapability,
  style: GarmentStyle,
  field: CapabilityStyleField,
): StyleRequirement | undefined {
  const value = style[field];
  if (value === undefined) return undefined;
  return capability.styleRequires?.find((r) => {
    if (r.field !== field || String(value) === r.neutral) return false;
    const sibling = style[r.requires.field];
    const read = sibling === undefined ? r.requires.absent : String(sibling);
    return !r.requires.values.includes(read);
  });
}

/**
 * Narrows an already-VALID spec (validateSpec has already run) to what
 * `capability` can honestly honor. Pure, never mutates `spec`. This is the
 * "checkEngineSupport may only report" half of #267's two-verbs rule --
 * `validateSpec` narrows untrusted wire data to the APP's vocabulary and
 * may substitute a default for garbage; this narrows the app's vocabulary
 * to the ENGINE's and may only report, because a legitimate stated intent
 * (the caller already chose "shirt collar", not "gnorf") must never be
 * silently swapped for something else.
 *
 * `[]` means fully supported. One gap per distinct problem: an unsupported
 * `type` short-circuits (there's nothing else to check), a missing
 * required-measurement set is one grouped gap, and each style field the
 * spec actually sets is checked in order (field support, then its enum
 * value or numeric range) -- an unsupported field short-circuits its own
 * value/range check, since checking a value for a field the engine doesn't
 * read at all would be reporting a problem that doesn't exist. #333: a field
 * that passes both is then checked against `capability.styleRequires` -- a
 * valid value whose sibling rules it out (a straight cuff on a short sleeve)
 * is one `styleRequires` gap.
 */
export function checkEngineSupport(
  capability: EngineCapability,
  spec: GarmentSpec,
  baseRow: Measurements,
): EngineGap[] {
  if (!capability.types.includes(spec.type)) {
    return [{ kind: "type", type: spec.type }];
  }

  const gaps: EngineGap[] = [];

  const missing = capability.measurements.required.filter((key) => {
    const v = baseRow[key];
    return typeof v !== "number" || !Number.isFinite(v);
  });
  if (missing.length > 0) {
    gaps.push({ kind: "measurements", missing });
  }

  const supportedFields = new Set<CapabilityStyleField>(
    capability.styleFieldsByType[spec.type],
  );
  for (const key of Object.keys(spec.style) as (keyof GarmentStyle)[]) {
    if (key === "sleeveRefit") continue; // internal, never AI/user-set
    const field = key as CapabilityStyleField;
    const value = spec.style[key];
    if (value === undefined) continue;

    if (!supportedFields.has(field)) {
      gaps.push({ kind: "styleField", field });
      continue;
    }
    if ((STYLE_ENUM_FIELDS as readonly string[]).includes(field)) {
      const allowed = capability.styleEnumsByType[spec.type][
        field as keyof StyleEnums
      ] as readonly string[];
      if (!allowed.includes(value as string)) {
        gaps.push({ kind: "styleValue", field, value: String(value) });
        continue;
      }
    } else if ((STYLE_LIMIT_FIELDS as readonly string[]).includes(field)) {
      const range =
        capability.styleLimits[field as keyof EngineCapability["styleLimits"]];
      if (
        typeof value === "number" &&
        (value < range.min || value > range.max)
      ) {
        gaps.push({ kind: "styleLimit", field, range });
        continue;
      }
    }
    const unmet = unmetStyleRequirement(capability, spec.style, field);
    if (unmet) {
      gaps.push({ kind: "styleRequires", field, requires: unmet.requires });
    }
  }

  return gaps;
}
