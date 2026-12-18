import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { suggestedMeasurements } from "@/lib/production/geometry";
import { sameSource, type ProductionDraft } from "@/lib/production/model";
import type { ProductionProject } from "@/lib/production/project";
import { Field, NumberField, Section, selectClass, TextField } from "./Fields";

export function SheetEditor({
  project,
  draft,
  onChange,
}: {
  project: ProductionProject;
  draft: ProductionDraft;
  onChange: (draft: ProductionDraft) => void;
}) {
  const t = useTranslations("Production");
  const patternData = useTranslations("PatternData");
  const [noMeasures, setNoMeasures] = useState(false);
  const measurements = draft.measurements;
  const addRows = (
    rows: Omit<ProductionDraft["measurements"][number], "id" | "tolerance">[],
  ) =>
    onChange({
      ...draft,
      measurements: [
        ...measurements,
        ...rows.map((row) => ({
          ...row,
          id: crypto.randomUUID(),
          tolerance: null,
        })),
      ].slice(0, 40),
    });
  const updateMeasurement = (
    id: string,
    patch: Partial<ProductionDraft["measurements"][number]>,
  ) =>
    onChange({
      ...draft,
      measurements: measurements.map((row) =>
        row.id === id ? { ...row, ...patch } : row,
      ),
    });
  const updateMaterial = (
    id: string,
    patch: Partial<ProductionDraft["materials"][number]>,
  ) =>
    onChange({
      ...draft,
      materials: draft.materials.map((row) =>
        row.id === id ? { ...row, ...patch } : row,
      ),
    });
  const updateConstruction = (
    id: string,
    patch: Partial<ProductionDraft["construction"][number]>,
  ) =>
    onChange({
      ...draft,
      construction: draft.construction.map((row) =>
        row.id === id ? { ...row, ...patch } : row,
      ),
    });

  return (
    <>
      <Section title={t("pieces")}>
        {project.pieces.length ? (
          <ul className="grid gap-2 sm:grid-cols-2">
            {project.pieces.map((piece, index) => (
              <li
                key={index}
                className="border-line text-ui flex justify-between gap-3 border-b pb-2"
              >
                <span>{piece.name}</span>
                <span>{piece.quantity}×</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted text-ui">{t("production_no_pieces")}</p>
        )}
      </Section>
      <Section title={t("measurements")}>
        <p className="text-muted text-ui">{t("measurementHelp")}</p>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={measurements.length >= 40}
            onClick={() => addRows([{ name: "", method: "", values: [] }])}
          >
            {t("addMeasurement")}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={measurements.length >= 40}
            onClick={() =>
              addRows(
                t.raw("tshirtPoints") as {
                  name: string;
                  method: string;
                  values: [];
                }[],
              )
            }
          >
            {t("addTshirtPoints")}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              const suggestions = suggestedMeasurements(
                project,
                patternData,
                t,
              );
              setNoMeasures(suggestions.length === 0);
              if (suggestions.length === 0) return;
              const existing = measurements.map((row) => {
                const refreshed = suggestions.find(
                  (item) => item.name === row.name,
                );
                if (!refreshed) return row;
                return {
                  ...row,
                  values: refreshed.values.map((next) => {
                    const old = row.values.find(
                      (value) => value.size === next.size,
                    );
                    return old && !old.origin ? old : next;
                  }),
                };
              });
              const added = suggestions.filter(
                (item) => !measurements.some((row) => row.name === item.name),
              );
              onChange({
                ...draft,
                measurements: [
                  ...existing,
                  ...added.map((row) => ({
                    ...row,
                    id: crypto.randomUUID(),
                    tolerance: null,
                  })),
                ].slice(0, 40),
              });
            }}
          >
            {t("importMeasures")}
          </Button>
        </div>
        {noMeasures && (
          <p role="status" className="text-muted text-ui">
            {t("noMeasures")}
          </p>
        )}
        {measurements.map((row) => (
          <div key={row.id} className="border-line grid gap-3 border-t pt-3">
            <div className="grid items-start gap-3 sm:grid-cols-[1fr_2fr_9rem_auto]">
              <TextField
                label={t("point")}
                value={row.name}
                onChange={(name) => updateMeasurement(row.id, { name })}
              />
              <TextField
                label={t("method")}
                max={500}
                value={row.method}
                onChange={(method) => updateMeasurement(row.id, { method })}
              />
              <NumberField
                label={t("tolerance")}
                value={row.tolerance}
                onChange={(tolerance) =>
                  updateMeasurement(row.id, { tolerance })
                }
              />
              <Button
                className="self-end"
                type="button"
                variant="ghost"
                onClick={() =>
                  onChange({
                    ...draft,
                    measurements: measurements.filter(
                      (item) => item.id !== row.id,
                    ),
                  })
                }
              >
                {t("remove")}
              </Button>
            </div>
            <div className="flex flex-wrap gap-2">
              {project.sizes.slice(0, 100).map((size) => {
                const measurement = row.values.find(
                  (value) => value.size === size,
                );
                const origin = measurement?.origin;
                const stale =
                  origin && !sameSource(origin.source, project.source);
                return (
                  <div className="w-24" key={size}>
                    <NumberField
                      label={t("sizeCm", { size })}
                      value={measurement?.cm ?? null}
                      onChange={(cm) =>
                        updateMeasurement(row.id, {
                          values: [
                            ...row.values.filter(
                              (value) =>
                                value.size !== size &&
                                project.sizes.includes(value.size),
                            ),
                            { size, cm },
                          ],
                        })
                      }
                    />
                    {measurement?.cm != null && (
                      <span
                        className={`text-meta ${stale ? "text-alert" : "text-muted"}`}
                      >
                        {t(
                          `measureOrigin.${stale ? "stale" : (origin?.kind ?? "manual")}`,
                        )}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </Section>
      <Section title={t("materials")}>
        <p className="text-muted text-ui">{t("materialsHelp")}</p>
        {draft.materials.map((row) => (
          <div
            key={row.id}
            className="border-line grid items-end gap-2 border-b pb-3 sm:grid-cols-[2fr_1fr_1fr_1fr_auto]"
          >
            <TextField
              label={t("material")}
              value={row.name}
              onChange={(name) => updateMaterial(row.id, { name })}
            />
            <Field label={t("unit")} htmlFor={`material-unit-${row.id}`}>
              <select
                id={`material-unit-${row.id}`}
                className={selectClass}
                value={row.unit}
                onChange={(e) =>
                  updateMaterial(row.id, {
                    unit: e.target.value as typeof row.unit,
                  })
                }
              >
                {(["m", "kg", "unit"] as const).map((unit) => (
                  <option key={unit} value={unit}>
                    {t(`units.${unit}`)}
                  </option>
                ))}
              </select>
            </Field>
            <NumberField
              label={t("quantityPerGarment")}
              value={row.quantity}
              onChange={(quantity) => updateMaterial(row.id, { quantity })}
            />
            {!row.mainFabric && (
              <NumberField
                label={t("pricePerUnit")}
                value={row.price}
                onChange={(price) => updateMaterial(row.id, { price })}
              />
            )}
            <Button
              type="button"
              variant="ghost"
              onClick={() =>
                onChange({
                  ...draft,
                  materials: draft.materials.filter(
                    (item) => item.id !== row.id,
                  ),
                })
              }
            >
              {t("remove")}
            </Button>
            <label className="text-ui flex items-center gap-2 sm:col-span-full">
              <input
                type="checkbox"
                checked={row.mainFabric}
                onChange={(event) => {
                  const mainFabric = event.target.checked;
                  onChange({
                    ...draft,
                    materials: draft.materials.map((item) =>
                      item.id === row.id
                        ? { ...item, mainFabric }
                        : mainFabric
                          ? { ...item, mainFabric: false }
                          : item,
                    ),
                  });
                }}
              />
              {t("markMainFabric")}
            </label>
          </div>
        ))}
        <Button
          className="justify-self-start"
          type="button"
          variant="outline"
          disabled={draft.materials.length >= 50}
          onClick={() =>
            onChange({
              ...draft,
              materials: [
                ...draft.materials,
                {
                  id: crypto.randomUUID(),
                  name: "",
                  unit: "unit",
                  quantity: null,
                  price: null,
                  mainFabric: false,
                },
              ],
            })
          }
        >
          {t("addMaterial")}
        </Button>
      </Section>
      <Section title={t("construction")}>
        {draft.construction.map((row) => (
          <div
            key={row.id}
            className="grid items-end gap-2 sm:grid-cols-[1.3fr_1.3fr_1fr_2fr_auto]"
          >
            <TextField
              label={t("area")}
              value={row.area}
              onChange={(area) => updateConstruction(row.id, { area })}
            />
            <TextField
              label={t("seam")}
              value={row.seam}
              onChange={(seam) => updateConstruction(row.id, { seam })}
            />
            <NumberField
              label={t("allowance")}
              value={row.allowance}
              onChange={(allowance) =>
                updateConstruction(row.id, { allowance })
              }
            />
            <TextField
              label={t("finish")}
              value={row.finish}
              max={500}
              onChange={(finish) => updateConstruction(row.id, { finish })}
            />
            <Button
              type="button"
              variant="ghost"
              onClick={() =>
                onChange({
                  ...draft,
                  construction: draft.construction.filter(
                    (item) => item.id !== row.id,
                  ),
                })
              }
            >
              {t("remove")}
            </Button>
          </div>
        ))}
        <Button
          className="justify-self-start"
          type="button"
          variant="outline"
          disabled={draft.construction.length >= 50}
          onClick={() =>
            onChange({
              ...draft,
              construction: [
                ...draft.construction,
                {
                  id: crypto.randomUUID(),
                  area: "",
                  seam: "",
                  allowance: null,
                  finish: "",
                },
              ],
            })
          }
        >
          {t("addConstruction")}
        </Button>
      </Section>
    </>
  );
}
