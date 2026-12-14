// Opt-in, paid evaluation. Only the synthetic fixture below leaves this process.
import assert from "node:assert/strict";
import sharp from "sharp";
import { proposeGarment } from "../lib/ai";
import { mergeFormSpec, validateFormSpec } from "../lib/ai/formSpec";
import { lengthCandidate } from "../lib/import/length";
import {
  addMessage,
  applyGarmentSpec,
  seedPatternState,
} from "../lib/editor/state";
import { buildExportModel } from "../lib/export/model";
import { toDxf } from "../lib/export/dxf";
import { t } from "../lib/i18n/test-translate";
import { analyzeDxf } from "../lib/import/analyze";
import { parseDxf } from "../lib/import/dxf";
import { detectPieces } from "../lib/import/pieces";
import { buildLayerPreview } from "../lib/import/preview";
import { buildReconstructionContext } from "../lib/import/reconstructMeta";
import type { PatternState } from "../lib/types";
import messages from "../messages/pt-BR.json";

function measure(state: PatternState) {
  const raw = toDxf(buildExportModel(state.pattern, t));
  const doc = parseDxf(raw);
  const analysis = analyzeDxf(doc, "saia.dxf", raw.length);
  const pieces = detectPieces(
    doc,
    analysis.suggestedRoles,
    analysis.unitScaleToCm,
  );
  const dimensions = pieces.map((p) => [p.widthCm, p.heightCm]);
  return { doc, analysis, pieces, dimensions };
}

async function main() {
  const source = seedPatternState(t);
  const length = process.argv.includes("--custom") ? 68 : 60;
  applyGarmentSpec(
    source,
    {
      type: "skirt",
      gender: "female",
      measurementOverrides: {},
      style: { skirt: "straight", skirtLengthCm: length, seamAllowanceCm: 1 },
    },
    t,
  );
  const original = measure(source);
  assert.equal(original.analysis.unitScaleToCm, 0.1);
  assert.equal(original.pieces.length, 2);
  assert.equal(original.pieces[0].heightCm, length + 2);
  assert.equal(original.pieces[0].seamBoundsCm?.height, length);
  console.log("Source cut dimensions (cm)", original.dimensions);
  const preview = buildLayerPreview(original.doc);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="${preview.viewBox}" preserveAspectRatio="xMinYMin meet">${preview.segments
    .map(
      ({ d }) =>
        `<path d="${d}" fill="none" stroke="#1a1a1a" vector-effect="non-scaling-stroke"/>`,
    )
    .join("")}</svg>`;
  const image = await sharp(Buffer.from(svg))
    .flatten({ background: "white" })
    .png()
    .toBuffer();
  const labels = {
    [original.pieces[0].key]: { label: "skirtFront" },
    [original.pieces[1].key]: { label: "waistband" },
  } as const;
  const importContext = buildReconstructionContext(
    original.analysis.fileName,
    original.pieces,
    labels,
  );
  const formSpec = validateFormSpec(
    lengthCandidate(original.pieces, labels)?.spec,
    true,
  );
  assert.equal(formSpec?.style.skirtLengthCm, length);
  if (!process.argv.includes("--paid")) return;
  assert.equal(process.env.LLM_PROVIDER, "openai");
  assert.equal(process.env.OPENAI_BASE_URL, "https://api.openai.com/v1");
  assert(process.env.OPENAI_API_KEY);
  const state = seedPatternState(t);
  let turn = 0;
  async function request(text: string, importing: boolean, answering = false) {
    addMessage(state, {
      id: String(++turn),
      text,
      author: "user",
      createdAt: Date.now(),
    });
    const result = await proposeGarment(state, {
      answering,
      ...(importing && formSpec && { formSpec }),
      ...(importing && {
        importContext,
        images: [
          { mediaType: "image/png" as const, base64: image.toString("base64") },
        ],
      }),
      telemetry: ({ model, latencyMs, usage }) =>
        console.log(model, latencyMs, usage),
    });
    addMessage(state, {
      id: String(++turn),
      text: result.assistantMessage,
      author: "ai",
      createdAt: Date.now(),
      ...(result.questions && { questions: result.questions }),
    });
    if (result.decision === "apply" && result.spec) {
      const spec =
        importing && formSpec
          ? mergeFormSpec(result.spec, formSpec)
          : result.spec;
      applyGarmentSpec(state, spec, t);
    }
    return result;
  }
  let draft = await request(
    messages.Import.reconstructionMessage.replace(
      "{fileName}",
      original.analysis.fileName,
    ),
    true,
  );
  if (draft.decision === "ask")
    draft = await request(messages.Import.autoDefaultMessage, true, true);
  assert.equal(draft.decision, "apply");
  const reconstructed = measure(state);
  console.log(
    "Reconstructed",
    state.pattern.spec?.type,
    reconstructed.dimensions,
  );
  const edit = await request(
    "Encurte a saia em 5 cm, mantendo o cós e a margem de costura.",
    false,
  );
  assert.equal(edit.decision, "apply");
  const adjusted = measure(state);
  console.log("Adjusted", adjusted.dimensions);
  assert.equal(draft.spec?.type, "skirt");
  assert.equal(edit.spec?.type, "skirt");
  assert.equal(
    adjusted.pieces[0].heightCm,
    reconstructed.pieces[0].heightCm! - 5,
  );
  assert.deepEqual(
    adjusted.dimensions.slice(1),
    reconstructed.dimensions.slice(1),
  );
  assert.deepEqual(reconstructed.dimensions, original.dimensions);
}

main().catch((error) => {
  console.error("DXF evaluation failed", error.message);
  process.exitCode = 1;
});
