import { useId, useState } from "react";
import Image from "next/image";
import { useFormatter, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { prepareImage } from "@/lib/editor/attachment";
import {
  photoSchema,
  sampleResult,
  type Production,
  type ProductionIssue,
  type SampleInput,
} from "@/lib/production/model";
import {
  Field,
  NumberField,
  PhotoPicker,
  Section,
  selectClass,
  TextField,
} from "./Fields";

export async function prepareProductionPhoto(file: File) {
  const prepared = await prepareImage(file, 900);
  if ("error" in prepared) return null;
  const result = photoSchema.safeParse(prepared);
  if (result.success) return result.data;
  const smaller = photoSchema.safeParse(await prepareImage(file, 540));
  return smaller.success ? smaller.data : null;
}

export function SourceLabel({ source }: { source: ProductionIssue["source"] }) {
  const t = useTranslations("Production");
  return (
    <>
      {source.cadRevision === null
        ? t("patternSource", { version: source.patternVersion })
        : t("cadSource", {
            version: source.patternVersion,
            cad: source.cadRevision,
          })}
    </>
  );
}

export function Photos({
  photos,
  remove,
}: {
  photos: SampleInput["photos"];
  remove?: (index: number) => void;
}) {
  const t = useTranslations("Production");
  return (
    <div className="flex flex-wrap gap-3">
      {photos.map((photo, index) => (
        <figure key={index} className="grid gap-1">
          <Image
            unoptimized
            src={`data:image/jpeg;base64,${photo.base64}`}
            alt={t("photoNumber", { number: index + 1 })}
            width={180}
            height={135}
            className="rounded-item bg-surface-alt h-32 w-44 object-contain"
          />
          {remove && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => remove(index)}
            >
              {t("removePhoto", { number: index + 1 })}
            </Button>
          )}
        </figure>
      ))}
    </div>
  );
}

function SampleRows({
  issue,
  sample,
  onChange,
}: {
  issue: ProductionIssue;
  sample: SampleInput;
  onChange?: (entry: SampleInput["measurements"][number]) => void;
}) {
  const t = useTranslations("Production");
  const fmt = useFormatter();
  const cm = (value: number | null) =>
    value === null
      ? t("missing")
      : t("cm", { value: fmt.number(value, { maximumFractionDigits: 2 }) });
  return (
    <div className="divide-line divide-y">
      {issue.sheet.measurements.map((point) => {
        const entry = sample.measurements.find(
          (row) => row.pointId === point.id,
        ) ?? { pointId: point.id, measured: null, correction: "" };
        const comparison = sampleResult(issue, sample.size, entry);
        return (
          <div
            key={point.id}
            className="grid items-start gap-3 py-3 sm:grid-cols-[1.5fr_1fr_1.5fr]"
          >
            <div className="text-ui grid gap-1">
              <strong>{point.name}</strong>
              {point.method && (
                <span className="text-muted">{point.method}</span>
              )}
              <span>
                {t("targetWithTolerance", {
                  target: cm(comparison.target),
                  tolerance: cm(comparison.tolerance),
                })}
              </span>
            </div>
            <div className="text-ui grid gap-1">
              {onChange ? (
                <NumberField
                  label={t("measured")}
                  value={entry.measured}
                  onChange={(measured) => onChange({ ...entry, measured })}
                />
              ) : (
                <span>{t("measuredValue", { value: cm(entry.measured) })}</span>
              )}
              {comparison.difference !== null && (
                <span
                  className={
                    comparison.within === false
                      ? "text-alert font-semibold"
                      : "text-muted"
                  }
                >
                  {t(
                    comparison.within === false
                      ? "outside"
                      : comparison.within === true
                        ? "within"
                        : "difference",
                    { value: cm(comparison.difference) },
                  )}
                </span>
              )}
            </div>
            {onChange ? (
              <TextField
                label={t("correction")}
                value={entry.correction}
                max={500}
                onChange={(correction) => onChange({ ...entry, correction })}
              />
            ) : (
              entry.correction && (
                <p className="text-ui">
                  {t("correctionValue", { value: entry.correction })}
                </p>
              )
            )}
          </div>
        );
      })}
    </div>
  );
}

export function Samples({
  production,
  busy,
  onAdd,
}: {
  production: Production;
  busy: boolean;
  onAdd: (sample: SampleInput) => Promise<boolean>;
}) {
  const t = useTranslations("Production");
  const fmt = useFormatter();
  const latest = production.issues[0];
  if (!latest)
    return (
      <Section title={t("samples")}>
        <p>{t("needIssue")}</p>
      </Section>
    );
  return (
    <>
      <SampleForm
        key={latest.id}
        issues={production.issues}
        busy={busy}
        onAdd={onAdd}
      />
      <Section title={t("sampleHistory")}>
        {production.samples.length === 0 && (
          <p className="text-muted text-ui">{t("noSamples")}</p>
        )}
        {production.samples.map((sample) => {
          const issue = production.issues.find(
            (item) => item.id === sample.issueId,
          );
          if (!issue) return null;
          return (
            <details
              key={sample.id}
              className="rounded-item border-line text-ui border p-3"
            >
              <summary className="cursor-pointer font-medium">
                {sample.stage} · {sample.size} ·{" "}
                {fmt.dateTime(new Date(sample.createdAt), {
                  dateStyle: "short",
                  timeStyle: "short",
                })}
              </summary>
              <div className="mt-2 grid gap-3">
                <p className="text-muted">
                  {t("issuedOn", {
                    date: fmt.dateTime(new Date(issue.issuedAt), {
                      dateStyle: "short",
                    }),
                  })}{" "}
                  · <SourceLabel source={issue.source} />
                </p>
                <SampleRows issue={issue} sample={sample} />
                {sample.notes && (
                  <p className="whitespace-pre-wrap">{sample.notes}</p>
                )}
                <Photos photos={sample.photos} />
              </div>
            </details>
          );
        })}
      </Section>
    </>
  );
}

function SampleForm({
  issues,
  busy,
  onAdd,
}: {
  issues: ProductionIssue[];
  busy: boolean;
  onAdd: (sample: SampleInput) => Promise<boolean>;
}) {
  const t = useTranslations("Production");
  const fmt = useFormatter();
  const [sample, setSample] = useState<SampleInput>(() => ({
    issueId: issues[0].id,
    size: issues[0].sizes[0] ?? "",
    stage: "",
    notes: "",
    measurements: [],
    photos: [],
  }));
  const fieldsId = useId();
  const [photoError, setPhotoError] = useState(false);
  const [reading, setReading] = useState(false);
  const issue = issues.find((item) => item.id === sample.issueId) ?? issues[0];
  async function addPhotos(files: File[]) {
    setReading(true);
    const available = 3 - sample.photos.length;
    const photos = await Promise.all(
      files.slice(0, available).map(prepareProductionPhoto),
    );
    setPhotoError(
      files.length > available || photos.some((photo) => photo === null),
    );
    setSample((state) => ({
      ...state,
      photos: [
        ...state.photos,
        ...photos.filter((photo) => photo !== null),
      ].slice(0, 3),
    }));
    setReading(false);
  }
  return (
    <Section title={t("newSample")}>
      <form
        className="grid gap-4"
        onSubmit={async (event) => {
          event.preventDefault();
          if (await onAdd(sample))
            setSample((state) => ({
              ...state,
              stage: "",
              notes: "",
              photos: [],
              measurements: [],
            }));
        }}
      >
        <fieldset disabled={busy || reading} className="grid gap-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label={t("issue")} htmlFor={`${fieldsId}-issue`}>
              <select
                id={`${fieldsId}-issue`}
                className={selectClass}
                value={sample.issueId}
                onChange={(event) => {
                  const next = issues.find(
                    (item) => item.id === event.target.value,
                  );
                  if (next)
                    setSample({
                      ...sample,
                      issueId: next.id,
                      size: next.sizes[0] ?? "",
                      measurements: [],
                    });
                }}
              >
                {issues.map((item) => (
                  <option key={item.id} value={item.id}>
                    {fmt.dateTime(new Date(item.issuedAt), {
                      dateStyle: "short",
                      timeStyle: "short",
                    })}{" "}
                    · {item.id.slice(0, 8)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t("size")} htmlFor={`${fieldsId}-size`}>
              <select
                id={`${fieldsId}-size`}
                className={selectClass}
                value={sample.size}
                onChange={(e) =>
                  setSample({
                    ...sample,
                    size: e.target.value,
                    measurements: [],
                  })
                }
              >
                {issue.sizes.map((size) => (
                  <option key={size}>{size}</option>
                ))}
              </select>
            </Field>
            <TextField
              label={t("stage")}
              value={sample.stage}
              onChange={(stage) => setSample({ ...sample, stage })}
            />
          </div>
          <SampleRows
            issue={issue}
            sample={sample}
            onChange={(entry) =>
              setSample({
                ...sample,
                measurements: [
                  ...sample.measurements.filter(
                    (row) => row.pointId !== entry.pointId,
                  ),
                  entry,
                ],
              })
            }
          />
          <TextField
            label={t("sampleNotes")}
            multiline
            max={2000}
            value={sample.notes}
            onChange={(notes) => setSample({ ...sample, notes })}
          />
          {sample.photos.length < 3 && (
            <PhotoPicker
              label={t("samplePhotos")}
              multiple
              onPick={(files) => void addPhotos(files)}
            />
          )}
          {photoError && (
            <p role="alert" className="text-alert text-ui">
              {t("photoError")}
            </p>
          )}
          <Photos
            photos={sample.photos}
            remove={(index) =>
              setSample({
                ...sample,
                photos: sample.photos.filter((_, i) => i !== index),
              })
            }
          />
          <Button
            type="submit"
            className="justify-self-start"
            disabled={!sample.stage.trim() || !sample.size}
          >
            {t("saveSample")}
          </Button>
        </fieldset>
      </form>
    </Section>
  );
}
