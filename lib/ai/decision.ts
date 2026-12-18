import type { GarmentSpec, ClarifyQuestion } from "@/lib/types";
import { validateSpec, validateQuestions } from "@/lib/draft/garment";
import { MOLDAI_CAPABILITY } from "@/lib/draft/engine/capability";
import {
  describeSpecAdjustments,
  type SpecAdjustment,
} from "@/lib/draft/specAdjustments";
import type { RawToolInput } from "./schema";

export type Decision = "apply" | "decline" | "ask" | "explain";
const DECISIONS: Decision[] = ["apply", "decline", "ask", "explain"];

export interface AiDecision {
  decision: Decision;
  spec: GarmentSpec;
  questions?: ClarifyQuestion[];
  declineReason?: string;
  assistantMessage: string;
  // #258: the model's own part-by-part read of an attached image, carried
  // through for every decision (not just apply) -- an image can arrive
  // alongside a clarifying question or a decline too. Absent whenever the
  // model omitted it (no image on the turn, or an image turn where the model
  // simply skipped it) -- never fatal, never a refund; see
  // RawToolInput.garmentReading's own doc (lib/ai/schema.ts).
  garmentReading?: string;
  // #138: only ever true for decision="explain" -- see RawToolInput's own
  // doc (lib/ai/schema.ts) for why this needs to be a structured signal
  // rather than the route sniffing assistantMessage's text.
  assemblyOrder?: boolean;
  // #250: every field validateSpec had to substitute a default for or
  // clamp to a bound, computed here (the one place both the raw payload
  // and the validated spec exist) via describeSpecAdjustments -- pure diff,
  // validateSpec's own signature untouched. Optional and omitted entirely
  // when empty, so a clean spec adds nothing to this object and every
  // existing bare-literal AiDecision mock (route.test.ts) keeps typechecking.
  adjustments?: SpecAdjustment[];
}

// Some models fill unrelated options with explicit negatives. Remove only
// those placeholders. Retain positive requests for the unsupported-option
// notice and keep meaningful negatives on garments that support them.
function validateModelSpec(raw: unknown) {
  const spec = validateSpec(raw);
  const adjustments = describeSpecAdjustments(raw, spec);
  const fields: readonly string[] =
    MOLDAI_CAPABILITY.styleFieldsByType[spec.type];
  for (const key of Object.keys(spec.style) as (keyof GarmentSpec["style"])[]) {
    const value = spec.style[key];
    const applicable =
      fields.includes(key) && (key !== "cuff" || spec.style.sleeve === "long");
    if (!applicable && (value === false || value === "none")) {
      delete spec.style[key];
    }
  }
  return { spec, adjustments };
}

// Pure post-processing of the model's raw tool payload. Normalizes ask→apply
// when there are no usable questions or the user is answering (redundant
// guard for the prompt rule: when answering, never ask again), and
// validates/clamps the untrusted spec. Throws when the model wants to apply
// but sent no usable spec object (missing, null, or an array): validateSpec
// would fabricate a default blouse from any of those, whereas throwing makes
// the generate route refund the credit. Throws the same way for an explain
// carrying no message, for the same reason.
export function resolveDecision(
  input: RawToolInput,
  answering: boolean,
): AiDecision {
  // #99: `input` is only asserted to be RawToolInput (`as RawToolInput` at
  // the call site), never actually checked — a truncated or malformed
  // tool_use.input can carry `decision: undefined` or an unrecognized
  // string. Without this guard neither throw below fires (both test for
  // specific values), so it fell through to validateSpec(undefined),
  // fabricating and silently applying a default blouse over whatever the
  // user actually had, and charging for it.
  if (!DECISIONS.includes(input.decision)) {
    throw new Error(`unrecognized decision: ${String(input.decision)}`);
  }
  // #53: RawToolInput types this as `string`, but that's only ever asserted
  // at the SDK boundary (lib/ai/index.ts), never checked — an absent or
  // non-string assistantMessage must not reach the persisted chat bubble as
  // `text: decision.assistantMessage`, which the route writes verbatim.
  // Computed once, used by both return sites below (the second one used to
  // return the unchecked `input.assistantMessage` instead of this).
  const message =
    typeof input.assistantMessage === "string" ? input.assistantMessage : "";
  // #258: same "asserted, never checked" gap as assistantMessage/decision
  // above -- a missing or non-string garmentReading (no image on the turn,
  // or an image turn the model simply didn't read) is never fatal, so this
  // just normalizes to undefined rather than throwing or defaulting to "".
  const garmentReading =
    typeof input.garmentReading === "string" &&
    input.garmentReading.trim() !== ""
      ? input.garmentReading.trim()
      : undefined;
  if (input.decision === "ask" && !answering) {
    const questions = validateQuestions(input.questions);
    if (questions.length > 0) {
      const { spec, adjustments } = validateModelSpec(input.spec);
      return {
        decision: "ask",
        spec,
        questions,
        assistantMessage: message,
        ...(garmentReading ? { garmentReading } : {}),
        ...(adjustments.length > 0 ? { adjustments } : {}),
      };
    }
  }
  const decision = input.decision === "ask" ? "apply" : input.decision;
  if (
    decision === "apply" &&
    (typeof input.spec !== "object" ||
      input.spec === null ||
      Array.isArray(input.spec))
  ) {
    throw new Error("decision=apply without a spec object");
  }
  // For explain the message IS the payload, so an empty one is unusable.
  // Throwing puts it through the route's catch (refund + error) rather than
  // charging a credit for an empty bubble.
  if (decision === "explain" && message.trim() === "") {
    throw new Error("decision=explain without an assistantMessage");
  }
  const { spec, adjustments } = validateModelSpec(input.spec);
  return {
    decision,
    spec,
    declineReason: input.declineReason,
    assistantMessage: message,
    ...(garmentReading ? { garmentReading } : {}),
    // #138: only carried through for explain -- an apply/decline that
    // happened to echo the flag (a model quirk, not a valid combination per
    // the prompt's own instruction) must not tag an applied draft's chat
    // bubble with the assembly disclaimer.
    ...(decision === "explain" && input.assemblyOrder === true
      ? { assemblyOrder: true }
      : {}),
    ...(adjustments.length > 0 ? { adjustments } : {}),
  };
}
