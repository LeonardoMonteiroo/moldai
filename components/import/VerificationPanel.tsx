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
import { useRef, useState } from "react";
import { toCad } from "@/lib/import/toCad";
import { lengthCandidate } from "@/lib/import/length";

// Open the actual DXF geometry by default. Image reconstruction is optional.
export function VerificationPanel() {
  const t = useTranslations("Import");
  const router = useRouter();
  const analysis = useImportStore((s) => s.analysis);
  const doc = useImportStore((s) => s.doc);
  const roles = useImportStore((s) => s.roles);
  const [scale, setScale] = useState("");
  const [opening, setOpening] = useState(false);
  const [failed, setFailed] = useState(false);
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

  const unit = analysis.unitScaleToCm ?? Number(scale);
  async function openCad() {
    if (!doc || !analysis || opening) return;
    setOpening(true);
    setFailed(false);
    try {
      const names = Object.fromEntries(
        pieces.map((piece, i) => {
          const label = labels[piece.key]?.label ?? piece.suggestedLabel;
          return [
            piece.key,
            labels[piece.key]?.customName?.trim() ||
              (label && label !== "other"
                ? t("pieceLabel." + label)
                : t("cadPiece", { number: i + 1 })),
          ];
        }),
      );
      const document = toCad(doc, roles, names, unit);
      const result = await fetch("/api/patterns/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: analysis.fileName.replace(/\.dxf$/i, ""),
          document,
        }),
      });
      if (!result.ok) throw new Error();
      const { id } = await result.json();
      router.push("/pattern/" + encodeURIComponent(id));
    } catch {
      setFailed(true);
      setOpening(false);
    }
  }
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
        <p className="text-ui text-muted-2">{t("cadNote")}</p>
        {analysis.unitScaleToCm === null && (
          <label className="text-ui flex flex-col gap-1">
            {t("cadUnit")}
            <select
              className="border-border bg-surface rounded-md border p-2"
              value={scale}
              onChange={(e) => setScale(e.target.value)}
            >
              <option value="">{t("chooseUnit")}</option>
              <option value="0.1">mm</option>
              <option value="1">cm</option>
              <option value="2.54">pol</option>
              <option value="100">m</option>
            </select>
          </label>
        )}
        {failed && (
          <p role="alert" className="text-alert text-ui">
            {t("cadError")}
          </p>
        )}
        <Button
          disabled={
            !analysis.pieceCount ||
            !unit ||
            creating ||
            opening ||
            doc.truncated
          }
          onClick={openCad}
        >
          {opening ? t("cadOpening") : t("cadOpen")}
        </Button>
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
        <div className="flex flex-wrap items-center justify-between gap-[10px]">
          {credits && (
            <span className="text-meta text-muted">
              {t("balanceLabel", { balance: credits.balance })}
            </span>
          )}
          <div className="ml-auto flex flex-wrap items-center gap-[10px]">
            <Button variant="outline" onClick={reset}>
              {t("cancelButton")}
            </Button>
            <Button
              variant="outline"
              disabled={analysis.pieceCount === 0 || creating || opening}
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
