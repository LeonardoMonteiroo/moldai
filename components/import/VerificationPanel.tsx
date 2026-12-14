"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useImportStore } from "@/lib/importStore";
import { buildLayerPreview } from "@/lib/import/preview";
import { renderPreviewImage } from "./renderPreviewImage";
import { COSTS } from "@/lib/types";
import { useRef } from "react";
import { lengthCandidate } from "@/lib/import/length";

/**
 * What was found in the file, before anything is persisted, plus the real
 * "Importar molde" action (#238 follow-up): render the layer preview to an
 * image, attach it to a brand-new Pattern's first `generate` call alongside
 * measured piece data, and navigate to the result. See
 * docs/superpowers/specs/2026-08-28-dxf-import-pattern-creation-design.md
 * for why the created Pattern is an ordinary AI-drafted one, not a literal
 * trace of the file.
 */
export function VerificationPanel() {
  const t = useTranslations("Import");
  const router = useRouter();
  const analysis = useImportStore((s) => s.analysis);
  const doc = useImportStore((s) => s.doc);
  const reset = useImportStore((s) => s.reset);
  const creating = useImportStore((s) => s.creating);
  const actionError = useImportStore((s) => s.actionError);
  const credits = useImportStore((s) => s.credits);
  const pieces = useImportStore((s) => s.pieces);
  const labels = useImportStore((s) => s.pieceLabels);
  const candidate = lengthCandidate(pieces, labels);
  const confirmation = useRef<HTMLInputElement>(null);
  const createPatternFromImport = useImportStore(
    (s) => s.createPatternFromImport,
  );

  if (!analysis || !doc) return null;

  async function handleImport() {
    const confirmed = confirmation.current?.checked
      ? candidate?.spec
      : undefined;
    const preview = buildLayerPreview(doc!);
    const file = await renderPreviewImage(preview);
    const id = await createPatternFromImport(
      file,
      t("reconstructionMessage", { fileName: analysis!.fileName }),
      t("autoDefaultMessage"),
      ...(confirmed ? [confirmed] : []),
    );
    if (id) router.push(`/pattern/${id}`);
  }

  return (
    <div className="border-border bg-surface flex min-h-0 flex-col gap-[14px] rounded-lg border p-[18px]">
      <span className="text-meta text-muted tracking-eyebrow uppercase">
        {t("verificationSectionLabel")}
      </span>
      <ul role="status" className="flex flex-col gap-[6px]">
        {analysis.checks.map((check, i) => (
          <li
            key={i}
            className={
              "text-ui " +
              (check.level === "ok" ? "text-olive-dark" : "text-amber-text")
            }
          >
            {t("checks." + check.code, check.values)}
          </li>
        ))}
      </ul>
      <div className="mt-auto flex flex-col gap-[10px] border-t pt-[14px]">
        <p className="text-ui text-muted-2">{t("reconstructionNote")}</p>
        {candidate && (
          <label className="text-ui flex items-start gap-2">
            <input
              type="checkbox"
              ref={confirmation}
              disabled={creating}
              key={JSON.stringify(candidate.spec)}
              className="mt-1"
            />
            {t(
              candidate.spec.type === "skirt"
                ? "confirmSkirt"
                : "confirmTrousers",
              { length: candidate.length },
            )}
          </label>
        )}
        {actionError === "insufficient_credits" && (
          <p className="text-ui text-amber-text">
            {t("insufficientCreditsError")}{" "}
            <Link href="/settings?section=plan" className="underline">
              {t("buyCreditsLink")}
            </Link>
          </p>
        )}
        {actionError === "image_failed" && (
          <p className="text-ui text-amber-text">{t("imageFailedError")}</p>
        )}
        {actionError &&
          actionError !== "insufficient_credits" &&
          actionError !== "image_failed" && (
            <p className="text-ui text-amber-text">{t("createError")}</p>
          )}
        <div className="flex items-center justify-between gap-[10px]">
          {credits && (
            <span className="text-meta text-muted">
              {t("balanceLabel", { balance: credits.balance })}
            </span>
          )}
          <div className="ml-auto flex items-center gap-[10px]">
            <Button variant="outline" onClick={reset}>
              {t("cancelButton")}
            </Button>
            <Button
              disabled={analysis.pieceCount === 0 || creating}
              onClick={handleImport}
            >
              {creating
                ? t("creatingLabel")
                : t("createButton", { cost: COSTS.adjust })}
            </Button>
            <Badge variant="soon">{t("betaBadge")}</Badge>
          </div>
        </div>
      </div>
    </div>
  );
}
