import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  buildSystem,
  buildDynamicSection,
  staticSectionsFor,
  COST_DESCRIPTIONS,
} from "./prompt";
import type { GarmentSpec, PatternState } from "@/lib/types";
import {
  STYLE_LIMITS,
  NECKLINES,
  SLEEVES,
  SKIRTS,
  COLLARS,
  CUFFS,
  WAISTBANDS,
  FRONT_CLOSURES,
  FIT_CLASSES,
  PLEATS,
  STRETCH_CLASSES,
} from "@/lib/draft/garment";
import { MEASUREMENT_RANGES, SIZE_TABLE } from "@/lib/measurements";
import { COSTS } from "@/lib/types";
import { EXPORT_FORMATS } from "@/lib/export/formats";
import { DEFAULT_ENGINE_ID } from "@/lib/draft/engine/capability";

const STATIC_SECTIONS = staticSectionsFor(DEFAULT_ENGINE_ID);

function state(pieces: number, spec?: object): PatternState {
  return {
    pattern: {
      pieces: Array.from({ length: pieces }, (_, i) => ({ id: `p${i}` })),
      spec,
      sizeTable: { M: { bust: 88 } },
    },
    chat: [],
    conflict: null,
  } as unknown as PatternState;
}

describe("buildSystem", () => {
  it("anchors relative edits to the active size and any explicit length", () => {
    const draft = state(1, {
      type: "skirt",
      style: {},
      measurementOverrides: {},
    });
    draft.pattern.baseSize = "M";
    draft.pattern.sizeTable = SIZE_TABLE;
    const prompt = () => buildDynamicSection(draft, { answering: false });
    expect(prompt()).toContain("Active base size: M");
    expect(prompt()).toContain(
      `without seam allowances: {"skirtLengthCm":${SIZE_TABLE.M.skirtLength}}`,
    );
    draft.pattern.spec!.style.skirtLengthCm = 68;
    expect(prompt()).toContain('without seam allowances: {"skirtLengthCm":68}');
  });
  it("shows a structured clarification example only before the first draft or answer", () => {
    const example = '"allowOther":true';
    expect(buildDynamicSection(state(0), { answering: false })).toContain(
      example,
    );
    expect(buildDynamicSection(state(0), { answering: true })).not.toContain(
      example,
    );
    expect(buildDynamicSection(state(1), { answering: false })).not.toContain(
      example,
    );
  });
  it("quotes the validator's real bounds", () => {
    const s = buildSystem(DEFAULT_ENGINE_ID, state(0), { answering: false });
    const a = STYLE_LIMITS.armholeDeepenCm;
    expect(s).toContain(`armholeDeepenCm: ${a.min}–${a.max} cm`);
    const b = MEASUREMENT_RANGES.bust;
    expect(s).toContain(`bust: ${b.min}–${b.max} cm`);
  });

  it("tells the model to clamp out-of-range values and say so", () => {
    expect(
      buildSystem(DEFAULT_ENGINE_ID, state(0), { answering: false }),
    ).toContain("# Out-of-range values");
  });

  // #270: Design2GarmentCode's own vision prompt exists to stop the model
  // from refusing/hedging on a photo of a garment worn by a person -- our
  // instruction states the same scope directly, in the cached static block
  // so it applies to every request regardless of size.
  it("scopes an attached photo to the garment, not any person wearing it", () => {
    expect(STATIC_SECTIONS).toContain("# Attached images");
    expect(STATIC_SECTIONS).toContain("never the person wearing it");
  });

  // #258: the garmentReading checklist has to name the SAME part vocabulary
  // validateSpec/checkEngineSupport clamp against, not a second hand-typed
  // list that could silently drift from it -- asserted here against the
  // real catalogs (lib/draft/garment.ts's own re-exports), never a pasted
  // literal.
  it("tells the model to fill garmentReading, checking the real style catalogs part by part", () => {
    const section = STATIC_SECTIONS.slice(
      STATIC_SECTIONS.indexOf("# Attached images"),
    );
    expect(section).toContain("garmentReading");
    for (const catalog of [
      NECKLINES,
      SLEEVES,
      SKIRTS,
      COLLARS,
      CUFFS,
      WAISTBANDS,
      FRONT_CLOSURES,
      FIT_CLASSES,
      STRETCH_CLASSES,
    ]) {
      for (const value of catalog) {
        expect(section).toContain(value);
      }
    }
  });

  it("blank pattern gets the from-scratch/underspecified rule", () => {
    const s = buildSystem(DEFAULT_ENGINE_ID, state(0), { answering: false });
    expect(s).toContain("BLANK pattern");
    expect(s).not.toContain("already applied");
  });

  it("omits the import-reconstruction section when importContext is not given", () => {
    expect(
      buildSystem(DEFAULT_ENGINE_ID, state(0), { answering: false }),
    ).not.toContain("Imported pattern reconstruction");
  });

  it("adds an import-reconstruction section that embeds importContext verbatim", () => {
    const ctx = "Detected 2 piece(s) on the file's own cut-line layer(s).";
    const s = buildSystem(DEFAULT_ENGINE_ID, state(0), {
      answering: false,
      importContext: ctx,
    });
    expect(s).toContain("Imported pattern reconstruction");
    expect(s).toContain(ctx);
  });

  it("tells the model to trust measured data over its own visual read", () => {
    const s = buildSystem(DEFAULT_ENGINE_ID, state(0), {
      answering: false,
      importContext: "some context",
    });
    expect(s).toMatch(/trust/i);
  });

  it("existing spec gets the full-updated-spec rule and embeds the spec JSON", () => {
    const s = buildSystem(DEFAULT_ENGINE_ID, state(3, { type: "tshirt" }), {
      answering: false,
    });
    expect(s).toContain("already applied");
    expect(s).not.toContain("BLANK pattern");
    expect(s).toContain('"type":"tshirt"');
  });

  it("answering adds the never-ask-again override", () => {
    expect(
      buildSystem(DEFAULT_ENGINE_ID, state(0), { answering: true }),
    ).toContain("Do NOT use decision=ask again");
    expect(
      buildSystem(DEFAULT_ENGINE_ID, state(0), { answering: false }),
    ).not.toContain("Do NOT use decision=ask again");
  });

  it("embeds the size table", () => {
    expect(
      buildSystem(DEFAULT_ENGINE_ID, state(0), { answering: false }),
    ).toContain('"bust":88');
  });

  it("quotes the app's real credit costs, as human-readable descriptions", () => {
    const s = buildSystem(DEFAULT_ENGINE_ID, state(0), { answering: false });
    for (const [label, cost] of COST_DESCRIPTIONS) {
      expect(s).toContain(`${label}: ${cost} credit`);
    }
  });

  it("never renders a raw COSTS enum key (e.g. 'cuttingPlan') for the model to quote verbatim", () => {
    // #108: the model once echoed the raw camelCase key "cuttingPlan" back
    // into a pt-BR answer instead of a translatable description. Guard
    // against any COSTS key shape (not just the ones that existed then)
    // leaking through unlabeled.
    const s = buildSystem(DEFAULT_ENGINE_ID, state(0), { answering: false });
    for (const key of Object.keys(COSTS)) {
      expect(s).not.toContain(`- ${key}:`);
    }
  });

  it("every cost quoted in the prompt corresponds to a real debit site", () => {
    // #108: COSTS.generate and COSTS.cuttingPlan were quoted here and in
    // /settings?section=plan but never debited anywhere — this is the
    // structural guard the display-only-constant class of bug needs: prove
    // each COST_DESCRIPTIONS entry's number is the one an actual route
    // debits (or, for the free action, that its route truly never debits).
    const read = (relPath: string) =>
      readFileSync(join(process.cwd(), relPath), "utf-8");

    const generateRoute = read("app/api/patterns/[id]/generate/route.ts");
    expect(generateRoute).toContain("COSTS.adjust");

    const graduateRoute = read("app/api/patterns/[id]/graduate/route.ts");
    expect(graduateRoute).toContain("COSTS.graduate");

    const resolveRoute = read(
      "app/api/patterns/[id]/conflict/resolve/route.ts",
    );
    expect(resolveRoute).not.toContain("debitWallet");
    expect(resolveRoute).not.toContain("withPatternAndWallet");

    // Exactly the three actions verified above — catches a new,
    // unverified entry being added to the prompt without extending this
    // test to check its route too.
    expect(COST_DESCRIPTIONS).toHaveLength(3);
    expect(COST_DESCRIPTIONS.map(([, cost]) => cost)).toEqual([
      COSTS.adjust,
      COSTS.graduate,
      COSTS.correction,
    ]);
  });

  it("lists every export format the app can actually write", () => {
    const s = buildSystem(DEFAULT_ENGINE_ID, state(0), { answering: false });
    for (const format of EXPORT_FORMATS) {
      expect(s).toContain(format);
    }
  });

  it("carries the knowledge sections and the explain policy", () => {
    const s = buildSystem(DEFAULT_ENGINE_ID, state(0), { answering: false });
    expect(s).toContain("# Modeling knowledge");
    expect(s).toContain("# Product facts");
    expect(s).toContain("- explain:");
  });

  it("blank pattern answers a question instead of clarifying it", () => {
    const s = buildSystem(DEFAULT_ENGINE_ID, state(0), { answering: false });
    expect(s).toContain("BLANK pattern");
    expect(s).toContain("a question still gets decision=explain");
  });

  // #125: the AI's only lever for "looser"/"more fitted" must be the fit
  // class, not measurementOverrides -- inflating the recorded body
  // measurements to fake ease corrupts the frozen sizeTable snapshot.
  it("instructs the model to express fit via the fit class, never via measurementOverrides", () => {
    const s = buildSystem(DEFAULT_ENGINE_ID, state(0), { answering: false });
    expect(s).toContain("fit (woven garments");
    expect(s).toContain("never by inflating measurementOverrides");
    expect(s).toContain("stretch (knit garments");
  });

  // #129/#130/#131: the sub-piece catalogs render from the same exported
  // constants the schema/validator use, and the model is told not to
  // silently substitute an unsupported shape.
  it("quotes the collar/cuff/waistband/frontClosure/pleats catalogs and tells the model not to silently substitute", () => {
    const s = buildSystem(DEFAULT_ENGINE_ID, state(0), { answering: false });
    for (const v of COLLARS) expect(s).toContain(v);
    for (const v of CUFFS) expect(s).toContain(v);
    for (const v of WAISTBANDS) expect(s).toContain(v);
    for (const v of FRONT_CLOSURES) expect(s).toContain(v);
    for (const v of PLEATS) expect(s).toContain(v);
    expect(s).toContain("don't silently substitute");
  });

  // #138: the sewing-order feature. The instruction section is always
  // present (it doesn't depend on a draft existing); the actual "Assembly
  // order" JSON only appears once buildAssemblyOrder can derive one (a
  // real spec/pieces/sizeTable/baseSize) -- state(0)'s own fixture never
  // sets baseSize (see the top-of-file `state()` helper), matching how
  // this file never asserts on the ease-report JSON's presence either.
  it("carries the assembly/sewing-order instruction and never-invent-a-step rule", () => {
    const s = buildSystem(DEFAULT_ENGINE_ID, state(0), { answering: false });
    expect(s).toContain("# Assembly / sewing order");
    expect(s).toContain("assemblyOrder=true");
    expect(s).toContain("Never invent, skip, reorder, or merge a step");
    expect(s).not.toContain('"steps":');
  });

  it("embeds the derived Assembly order JSON once a real spec/pieces/sizeTable/baseSize exist", () => {
    const withPieces: PatternState = {
      pattern: {
        id: "p1",
        name: "Molde",
        version: 1,
        baseSize: "M",
        unit: "cm",
        sizes: ["PP", "P", "M", "G", "GG"],
        sizesApplied: [],
        sizesPending: [],
        sizeTable: { M: SIZE_TABLE.M },
        pieces: [
          {
            id: "body-front",
            name: "Frente",
            qty: 1,
            outline: { kind: "polygon", points: "0,0" },
            label: { x: 0, y: 0 },
            detailRows: [],
          },
        ],
        spec: {
          type: "blouse",
          gender: "female",
          measurementOverrides: {},
          style: { sleeve: "short", darts: true },
        },
      },
      chat: [],
      conflict: null,
    };
    const s = buildSystem(DEFAULT_ENGINE_ID, withPieces, { answering: false });
    expect(s).toContain("Assembly order (structured");
    expect(s).toContain('"steps":');
    expect(s).toContain('"hasConflict":false');
    expect(s).toContain('"key":"shoulder"');
    expect(s).toContain('"key":"armhole-cap"');
  });
});

// #265: the piece the user had selected in the editor, threaded through as
// an optional scope. ProposeOptions.partScope is ALREADY the resolved
// display name by the time buildDynamicSection sees it (the generate
// route's own trust-boundary lookup); this file only has to prove the
// section renders when present and stays silent when absent.
describe("buildSystem: the scoped-part section", () => {
  const HEADING = "# Scoped part";

  it("omits the section entirely when no partScope is given", () => {
    const s = buildSystem(DEFAULT_ENGINE_ID, state(0), { answering: false });
    expect(s).not.toContain(HEADING);
  });

  it("names the scoped piece and instructs the model to leave other fields unchanged", () => {
    const s = buildSystem(DEFAULT_ENGINE_ID, state(0), {
      answering: false,
      partScope: "Manga",
    });
    expect(s).toContain(HEADING);
    expect(s).toContain('"Manga"');
    expect(s).toContain("unchanged");
  });

  it("lives in the dynamic block, leaving STATIC_SECTIONS untouched", () => {
    expect(STATIC_SECTIONS).not.toContain(HEADING);
    const dynamic = buildDynamicSection(state(0), {
      answering: false,
      partScope: "Gola",
    });
    expect(dynamic).toContain(HEADING);
  });
});

// The form's explicit choices reach the model as an instruction, so its own
// reply text stays coherent and it does not ask about an answered field.
// The structural guarantee is the merge the route applies afterwards; this
// section is what keeps the model's prose from contradicting it.
describe("buildSystem: the fields-already-decided section", () => {
  const HEADING = "# Fields already decided by the user";
  const formSpec: GarmentSpec = {
    type: "blouse",
    gender: "male",
    measurementOverrides: {},
    style: { collar: "band", sleeve: "long" },
  };

  it("omits the section entirely when no formSpec is given", () => {
    const s = buildSystem(DEFAULT_ENGINE_ID, state(0), { answering: false });
    expect(s).not.toContain(HEADING);
  });

  // "byte-identical to the pre-change output for the same state", proven
  // structurally rather than against a stored file: the whole prompt is
  // still exactly the two parts joined, and adding a formSpec only appends.
  it("keeps buildSystem as STATIC_SECTIONS plus the dynamic section, unchanged", () => {
    const opts = { answering: false };
    expect(buildSystem(DEFAULT_ENGINE_ID, state(0), opts)).toBe(
      `${STATIC_SECTIONS}\n\n${buildDynamicSection(state(0), opts)}`,
    );
  });

  it("appends the section without touching a byte of what came before", () => {
    const withoutForm = buildSystem(DEFAULT_ENGINE_ID, state(0), {
      answering: false,
    });
    const withForm = buildSystem(DEFAULT_ENGINE_ID, state(0), {
      answering: false,
      formSpec,
    });
    expect(withForm.startsWith(withoutForm)).toBe(true);
    const added = withForm.slice(withoutForm.length);
    expect(added.startsWith(`\n\n${HEADING}\n\n`)).toBe(true);
    expect(added.endsWith(`\n\n${JSON.stringify(formSpec)}`)).toBe(true);
  });

  it("emits the section exactly once", () => {
    const s = buildSystem(DEFAULT_ENGINE_ID, state(0), {
      answering: false,
      formSpec,
    });
    expect(s.split(HEADING)).toHaveLength(2);
  });

  it("embeds the form spec as JSON verbatim", () => {
    const s = buildSystem(DEFAULT_ENGINE_ID, state(0), {
      answering: false,
      formSpec,
    });
    expect(s).toContain(JSON.stringify(formSpec));
  });

  // The blank-pattern rule tells the model to `ask` whenever a from-scratch
  // request carries little more than a garment type -- exactly what a
  // minimally-filled form sends. The section has to read as the LATER
  // instruction, so assert the ordering, not just that both are present.
  it("comes after the blank-pattern ask instruction it overrides", () => {
    const s = buildSystem(DEFAULT_ENGINE_ID, state(0), {
      answering: false,
      formSpec,
    });
    const blankRule = s.indexOf("Only decision=ask when the request names");
    const section = s.indexOf(HEADING);
    expect(blankRule).toBeGreaterThan(-1);
    expect(section).toBeGreaterThan(blankRule);
  });

  it("overrides that rule in words, preferring apply over ask", () => {
    const s = buildSystem(DEFAULT_ENGINE_ID, state(0), {
      answering: false,
      formSpec,
    });
    expect(s).toContain("NOT underspecified");
    expect(s).toContain("prefer apply over ask");
  });

  it("tells the model not to ask about, and not to contradict, a listed field", () => {
    const s = buildSystem(DEFAULT_ENGINE_ID, state(0), {
      answering: false,
      formSpec,
    });
    expect(s).toContain("do NOT ask about it");
    expect(s).toContain("do NOT contradict it in assistantMessage");
  });

  // The section is per-call data, so it must live in the dynamic block --
  // STATIC_SECTIONS carries the Anthropic cache breakpoint and only stays a
  // cache hit while it is byte-identical across every user and request.
  it("lives in the dynamic block, leaving STATIC_SECTIONS untouched", () => {
    expect(STATIC_SECTIONS).not.toContain(HEADING);
    expect(STATIC_SECTIONS).not.toContain("prefer apply over ask");
    const dynamic = buildDynamicSection(state(0), {
      answering: false,
      formSpec,
    });
    expect(dynamic).toContain(HEADING);
  });
});

// #267: the Anthropic prompt cache's correctness depends on the SERIALIZED
// BYTES of the static system block + tool schema being identical across
// requests -- staticSectionsFor/toolFor are built eagerly, once per engine,
// specifically so a refactor here can't accidentally change a byte of that
// cached prefix. No other test in this file (or schema.test.ts) would catch
// a one-character change; every assertion here checks a substring or a
// structural property, never the whole rendered text. This is the one
// assertion that would.
//
// A DELIBERATE prompt change (new instruction, new catalog value, a prose
// edit) is expected to break this -- regenerate the hash below rather than
// treating a failure here as a bug on its own; the point is that a
// refactor cannot change these bytes silently, not that they may never
// change.
describe("prompt-cache byte stability", () => {
  it("staticSectionsFor + toolFor(moldai) hash to the pinned value", async () => {
    const { createHash } = await import("node:crypto");
    const { toolFor } = await import("./schema");
    const bytes =
      staticSectionsFor(DEFAULT_ENGINE_ID) +
      JSON.stringify(toolFor(DEFAULT_ENGINE_ID));
    const hash = createHash("sha256").update(bytes).digest("hex");
    // #262 + #252-follow-up: regenerated -- the "# Decision policy" ask
    // bullet (buildStaticSections) was rewritten so the model stops treating
    // neckline/sleeve/fit/length/size as always-required detail (every one
    // of those already has a drafter-side default) and reserves ask for a
    // request that names nothing beyond the garment type.
    // #244: regenerated again -- a new style field (pleats: box/inverted-box
    // on a standalone straight/a-line skirt) was added to the GarmentSpec
    // section, the "# Vocabulary mapping" prose, and the tool schema; the
    // "# Assembly / sewing order" section also gained a "pleat" step
    // description alongside "dart"/"seam"/"hem".
    // #259: regenerated once more -- riseCm joined the same three places
    // (style-field list, vocabulary mapping, tool schema) as a signed
    // waist-rise offset for skirts and trousers.
    // #260: and again -- the five descriptive-length-token style properties
    // joined the tool schema, the trouserLengthCm bullet now points at its
    // token twin, and the "# Descriptive length tokens" section instructs
    // the model to prefer a token over a free numeric estimate.
    // #262: and once more -- the "# Decision policy" ask bullet plus the
    // "# Language" section now tell the model to set `field` + EXACT catalog
    // tokens for a style-catalog question, and propose_garment's own
    // questions.items gained a `field` enum property (lib/ai/schema.ts) so
    // that request is structurally valid.
    // #258: and finally -- the "# Attached images" section now instructs the
    // model to fill garmentReading part-by-part before inferring the
    // GarmentSpec (ChatGarment's own two-stage chain of thought), and
    // "# Language" names garmentReading among the fields written in the
    // user's own language.
    // #319/#320: and once more -- "# Assembly / sewing order" now tells the
    // model how to phrase a "seam" step whose gatherRatio is below 1 (a
    // dart/pleat take-up, phrased as fold-then-match, never a mismatch) or
    // above 1 (deliberate fullness to distribute).
    // #326: and once more -- the trouserLengthCm bullet no longer claims the
    // field is "not sized per body/height"; it now grades proportionally by
    // waistToFloor across the pattern's other sizes, so the prose says so.
    // #327: and once more -- the fit bullet no longer names "skirt bodice"
    // (no drafter reads style.fit for a standalone skirt; the field is
    // blouse/dress only, matching MOLDAI_CAPABILITY.styleFieldsByType).
    // #328: and again -- the "# Vocabulary mapping" skirt clause no longer
    // maps the English "godet" to `gore` (in English a godet IS the
    // inserted triangular wedge, which no drafter here produces); it maps
    // "godê"/"gored skirt" instead and names the wedge insert as an
    // unsupported request, the same way the clause already names a
    // contoured waistband or a flare leg.
    // All deliberate, expected byte changes (see this describe block's own
    // comment), not a bug -- the eval harness (npm run eval:ai) is what
    // proves the behaviour is better, not this hash.
    expect(hash).toBe(
      "ba6af358f8e3e72e8313c804c5aaf7b0bf93641395c9d72da1aa514c929ef7c9",
    );
  });
});
