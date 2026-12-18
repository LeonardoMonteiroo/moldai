"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { AppShell } from "@/components/shared/AppShell";
import { Button } from "@/components/ui/button";
import {
  analyzeProductionReference,
  createPattern,
  errorCode,
  fetchProduction,
  generate,
  generateProductionFlats,
  saveProduction,
} from "@/lib/api-client";
import type { PreparedAttachment } from "@/lib/editor/attachment";
import { downloadFile, slug } from "@/lib/export/download";
import { cutEstimate } from "@/lib/production/geometry";
import {
  materialCosts,
  hasTshirtFlat,
  sameSource,
  type ProductionCommand,
  type ProductionDraft,
  type ProductionIssue,
} from "@/lib/production/model";
import { productionPdf } from "@/lib/production/pdf";
import type { ProductionWorkspace } from "@/lib/production/project";
import { MAX_CHAT_MESSAGE_LENGTH, MAX_PATTERN_NAME_LENGTH } from "@/lib/types";
import { FlatEditor, ReferenceEditor } from "./Design";
import { NumberField, Section } from "./Fields";
import { prepareProductionPhoto, Samples, SourceLabel } from "./Samples";
import { SheetEditor } from "./SheetEditor";

const sections = ["sheet", "samples", "reference", "cost"] as const;
const knownErrors = new Set([
  "production_conflict",
  "production_seam_conflict",
  "production_no_pieces",
  "production_limit",
  "insufficient_credits",
  "rate_limited",
  "bad_body",
  "photoError",
]);

export function ProductionWorkspaceView({
  initial,
  userEmail,
}: {
  initial: ProductionWorkspace;
  userEmail: string;
}) {
  const t = useTranslations("Production");
  const fmt = useFormatter();
  const router = useRouter();
  const [workspace, setWorkspace] = useState(initial);
  const [draft, setDraft] = useState(initial.production.draft);
  const [section, setSection] = useState<(typeof sections)[number]>("sheet");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [photo, setPhoto] = useState<PreparedAttachment | null>(null);
  const [generationTarget, setGenerationTarget] = useState<string | null>(null);
  const { production, project } = workspace;
  const latest = production.issues[0];
  const changed = draft !== production.draft;
  const stale = latest && !sameSource(latest.source, project.source);
  const id = project.pattern.id;

  useEffect(() => {
    if (busy) return;
    let current = true;
    const refreshSource = () => {
      void fetchProduction(id)
        .then((result) => {
          if (!current || result.production.revision !== production.revision)
            return;
          setWorkspace((state) =>
            sameSource(state.project.source, result.project.source)
              ? state
              : { ...state, project: result.project },
          );
        })
        .catch(() => {});
    };
    window.addEventListener("focus", refreshSource);
    return () => {
      current = false;
      window.removeEventListener("focus", refreshSource);
    };
  }, [busy, id, production.revision]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setNotice("");
    setError("");
    try {
      await action();
    } catch (failure) {
      const code = errorCode(failure);
      setError(t(knownErrors.has(code) ? code : "request_failed"));
    } finally {
      setBusy(false);
    }
  }

  async function mutate(command: ProductionCommand) {
    const result = await saveProduction(id, command);
    setWorkspace(result);
    if (command.action !== "sample" || !changed)
      setDraft(result.production.draft);
    return result;
  }

  async function download(issue: ProductionIssue) {
    const file = await productionPdf(issue, t);
    downloadFile(
      `${slug(issue.title)}-ficha-${issue.id.slice(0, 8)}.pdf`,
      "application/pdf",
      file,
    );
  }

  async function generateFromBriefing() {
    if (!draft.briefing?.garment.trim()) return;
    const keys = [
      "garment",
      "silhouette",
      "neckline",
      "sleeves",
      "length",
      "details",
    ] as const;
    const description = keys
      .flatMap((key) => {
        const value = draft.briefing?.[key].trim();
        return value ? [`${t(`brief.${key}`)} — ${value}`] : [];
      })
      .join("\n");
    if (description.length > MAX_CHAT_MESSAGE_LENGTH) {
      setError(t("briefTooLong", { max: MAX_CHAT_MESSAGE_LENGTH }));
      return;
    }
    const saved = await mutate({
      action: "save",
      revision: production.revision,
      draft,
    });
    let target = generationTarget ?? id;
    if (saved.project.pieces.length && target === id) {
      target = (
        await createPattern({
          name: draft.briefing.garment.trim().slice(0, MAX_PATTERN_NAME_LENGTH),
        })
      ).id;
      setGenerationTarget(target);
    }
    let targetWorkspace = saved;
    if (target !== id) {
      targetWorkspace = await fetchProduction(target);
      if (targetWorkspace.project.pieces.length) {
        router.push(`/pattern/${target}`);
        return;
      }
      if (
        JSON.stringify(targetWorkspace.production.draft.briefing) !==
        JSON.stringify(draft.briefing)
      ) {
        targetWorkspace = await saveProduction(target, {
          action: "save",
          revision: targetWorkspace.production.revision,
          draft: {
            ...targetWorkspace.production.draft,
            briefing: draft.briefing,
          },
        });
      }
    }
    const result = await generate(target, description, {
      cadRevision: targetWorkspace.project.source.cadRevision ?? 0,
    });
    if (result.status === "insufficient_credits") {
      setError(t("insufficient_credits"));
      return;
    }
    if (result.status === "ok" || result.status === "conflict") {
      router.push(`/pattern/${target}`);
      return;
    }
    if (
      result.status === "clarify" ||
      result.status === "answered" ||
      result.status === "declined"
    ) {
      setNotice(result.state.chat.at(-1)?.text ?? t("generationReview"));
      return;
    }
    setError(t("request_failed"));
  }

  return (
    <AppShell
      title={t("title")}
      subtitle={project.pattern.name}
      backHref={`/pattern/${id}`}
      credits={null}
      userEmail={userEmail}
      headerActions={
        <Button
          type="button"
          size="chrome"
          disabled={busy || !changed}
          onClick={() =>
            void run(async () => {
              await mutate({
                action: "save",
                revision: production.revision,
                draft,
              });
              setNotice(t("saved"));
            })
          }
        >
          {t("save")}
        </Button>
      }
    >
      <div className="mx-auto grid w-full max-w-6xl gap-4 overflow-auto px-4 py-5 sm:px-6">
        <nav aria-label={t("title")} className="flex flex-wrap gap-2">
          {sections.map((item) => (
            <Button
              key={item}
              type="button"
              variant={section === item ? "default" : "outline"}
              aria-current={section === item ? "page" : undefined}
              disabled={busy}
              onClick={() => setSection(item)}
            >
              {t(`sections.${item}`)}
            </Button>
          ))}
        </nav>
        <div className="text-ui flex flex-wrap items-center gap-2">
          <span className="text-muted">
            <SourceLabel source={project.source} />
          </span>
          {changed && <span className="text-muted">· {t("unsaved")}</span>}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                const result = await fetchProduction(id);
                if (
                  changed &&
                  result.production.revision !== production.revision
                ) {
                  setError(t("production_conflict"));
                  return;
                }
                setWorkspace(result);
                if (!changed) setDraft(result.production.draft);
              })
            }
          >
            {t("refresh")}
          </Button>
        </div>
        {stale && (
          <p
            role="status"
            className="rounded-item bg-amber-bg text-ui text-alert p-3"
          >
            {t("stale")}
          </p>
        )}
        {error && (
          <p
            role="alert"
            className="rounded-item bg-amber-bg text-ui text-alert p-3"
          >
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="rounded-item bg-surface-alt text-ui p-3">
            {notice}
          </p>
        )}
        {busy && (
          <p role="status" className="text-muted text-ui">
            {t("working")}
          </p>
        )}
        {section === "sheet" && (
          <>
            <Section title={t("issues")}>
              <p className="text-muted text-ui">{t("issueHelp")}</p>
              {project.hasSeamConflict && (
                <p role="alert" className="text-alert text-ui">
                  {t("production_seam_conflict")}
                </p>
              )}
              <Button
                className="justify-self-start"
                type="button"
                disabled={
                  busy || !project.pieces.length || project.hasSeamConflict
                }
                onClick={() =>
                  void run(async () => {
                    const result = await mutate({
                      action: "issue",
                      revision: production.revision,
                      source: project.source,
                      draft,
                    });
                    setNotice(t("issued"));
                    await download(result.production.issues[0]);
                  })
                }
              >
                {t("issuePdf")}
              </Button>
              {production.issues.length > 0 && (
                <ul className="divide-line divide-y">
                  {production.issues.map((issue) => (
                    <li
                      key={issue.id}
                      className="text-ui flex flex-wrap items-center justify-between gap-2 py-2"
                    >
                      <span>
                        {fmt.dateTime(new Date(issue.issuedAt), {
                          dateStyle: "short",
                          timeStyle: "short",
                        })}{" "}
                        · <SourceLabel source={issue.source} />
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={busy}
                        onClick={() => void run(() => download(issue))}
                      >
                        {t("downloadPdf")}
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </Section>
            <fieldset disabled={busy} className="grid gap-4">
              <SheetEditor
                project={project}
                draft={draft}
                onChange={setDraft}
              />
            </fieldset>
            <FlatEditor
              flats={draft.flats}
              busy={busy}
              fromPattern={hasTshirtFlat(project.pattern)}
              onChange={(flats) => setDraft({ ...draft, flats })}
              onGenerate={(notes) =>
                void run(async () => {
                  const result = await generateProductionFlats(
                    id,
                    draft.briefing,
                    notes,
                  );
                  setDraft({ ...draft, flats: result.value });
                })
              }
            />
          </>
        )}
        {section === "samples" && (
          <Samples
            production={production}
            busy={busy}
            onAdd={async (sample) => {
              let saved = false;
              await run(async () => {
                await mutate({
                  action: "sample",
                  revision: production.revision,
                  sample,
                });
                saved = true;
                setNotice(t("sampleSaved"));
              });
              return saved;
            }}
          />
        )}
        {section === "reference" && (
          <ReferenceEditor
            briefing={draft.briefing}
            photo={photo}
            busy={busy}
            hasPieces={project.pieces.length > 0}
            onChange={(briefing) => setDraft({ ...draft, briefing })}
            onPhoto={(file) =>
              void run(async () => {
                const prepared = await prepareProductionPhoto(file);
                if (prepared) setPhoto(prepared);
                else setError(t("photoError"));
              })
            }
            onAnalyze={() =>
              void run(async () => {
                if (!photo) return;
                const result = await analyzeProductionReference(id, photo);
                setDraft({ ...draft, briefing: result.value });
              })
            }
            onGenerate={() => void run(generateFromBriefing)}
          />
        )}
        {section === "cost" && (
          <CostEditor
            project={project}
            draft={draft}
            busy={busy}
            onChange={setDraft}
          />
        )}
      </div>
    </AppShell>
  );
}

function CostEditor({
  project,
  draft,
  busy,
  onChange,
}: {
  project: ProductionWorkspace["project"];
  draft: ProductionDraft;
  busy: boolean;
  onChange: (draft: ProductionDraft) => void;
}) {
  const t = useTranslations("Production");
  const patternData = useTranslations("PatternData");
  const fmt = useFormatter();
  const { consumption } = draft;
  const { widthCm, garments, plannedMetres, actualMetres, pricePerMetre } =
    consumption;
  const estimate = useMemo(
    () => cutEstimate(project, widthCm, garments, patternData),
    [project, widthCm, garments, patternData],
  );
  const planned = plannedMetres ?? estimate;
  const costs = materialCosts(draft, estimate);
  const metres = (value: number | null) =>
    value === null
      ? t("missing")
      : t("metres", { value: fmt.number(value, { maximumFractionDigits: 2 }) });
  const money = (value: number | null) =>
    value === null
      ? t("missing")
      : fmt.number(value, { style: "currency", currency: "BRL" });
  const update = (patch: Partial<typeof consumption>) =>
    onChange({ ...draft, consumption: { ...consumption, ...patch } });
  return (
    <>
      <Section title={t("consumption")}>
        <p className="text-ui text-muted">
          {t("estimateHelp", { size: project.baseSize })}
        </p>
        <fieldset
          disabled={busy}
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
        >
          <NumberField
            label={t("fabricWidth")}
            value={widthCm}
            min={20}
            max={500}
            onChange={(value) => update({ widthCm: value ?? 0 })}
          />
          <NumberField
            label={t("garments")}
            value={garments}
            min={1}
            max={250}
            step={1}
            onChange={(value) => update({ garments: value ?? 0 })}
          />
          <NumberField
            label={t("plannedLength")}
            value={plannedMetres}
            onChange={(value) => update({ plannedMetres: value })}
          />
          <NumberField
            label={t("actualLength")}
            value={actualMetres}
            onChange={(value) => update({ actualMetres: value })}
          />
          <NumberField
            label={t("fabricPrice")}
            value={pricePerMetre}
            onChange={(value) => update({ pricePerMetre: value })}
          />
        </fieldset>
        <dl className="text-ui grid gap-3 sm:grid-cols-3">
          <div>
            <dt className="text-muted">{t("computedEstimate")}</dt>
            <dd className="font-semibold">{metres(estimate)}</dd>
          </div>
          <div>
            <dt className="text-muted">{t("planned")}</dt>
            <dd className="font-semibold">{metres(planned)}</dd>
          </div>
          <div>
            <dt className="text-muted">{t("consumptionDelta")}</dt>
            <dd className="font-semibold">
              {metres(
                planned === null || actualMetres === null
                  ? null
                  : actualMetres - planned,
              )}
            </dd>
          </div>
        </dl>
        {estimate !== null && (
          <Button
            type="button"
            variant="outline"
            className="justify-self-start"
            disabled={busy}
            onClick={() =>
              update({ plannedMetres: Math.round(estimate * 100) / 100 })
            }
          >
            {t("useEstimate")}
          </Button>
        )}
        {estimate === null && (
          <p className="text-muted text-ui">{t("noEstimate")}</p>
        )}
      </Section>
      <Section title={t("costPerGarment")}>
        <p className="text-muted text-ui">{t("costHelp")}</p>
        <dl className="text-ui grid gap-3 sm:grid-cols-3">
          <div>
            <dt className="text-muted">{t("fabricCost")}</dt>
            <dd className="font-semibold">{money(costs.fabric)}</dd>
          </div>
          <div>
            <dt className="text-muted">{t("extraMaterialsCost")}</dt>
            <dd className="font-semibold">{money(costs.materialsTotal)}</dd>
          </div>
          <div>
            <dt className="text-muted">{t("totalCost")}</dt>
            <dd className="font-semibold">{money(costs.total)}</dd>
          </div>
        </dl>
      </Section>
    </>
  );
}
