import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  type Briefing,
  type ProductionDraft,
  type TechnicalFlat,
} from "@/lib/production/model";
import { COSTS } from "@/lib/types";
import { PhotoPicker, Section, TextField } from "./Fields";
import { Photos } from "./Samples";
import type { PreparedAttachment } from "@/lib/editor/attachment";

const emptyBriefing: Briefing = {
  garment: "",
  silhouette: "",
  neckline: "",
  sleeves: "",
  length: "",
  details: "",
  uncertainties: "",
};

export function ReferenceEditor({
  briefing,
  photo,
  busy,
  hasPieces,
  onChange,
  onPhoto,
  onAnalyze,
  onGenerate,
}: {
  briefing: Briefing | null;
  photo: PreparedAttachment | null;
  busy: boolean;
  hasPieces: boolean;
  onChange: (value: Briefing) => void;
  onPhoto: (file: File) => void;
  onAnalyze: () => void;
  onGenerate: () => void;
}) {
  const t = useTranslations("Production");
  const value = briefing ?? emptyBriefing;
  return (
    <Section title={t("reference")}>
      <p className="text-muted text-ui">{t("referenceHelp")}</p>
      <fieldset disabled={busy} className="grid gap-4">
        <PhotoPicker
          label={t("referencePhoto")}
          onPick={(files) => {
            if (files[0]) onPhoto(files[0]);
          }}
        />
        {photo && <Photos photos={[photo]} />}
        <Button
          type="button"
          variant="outline"
          className="justify-self-start"
          disabled={!photo}
          onClick={onAnalyze}
        >
          {t("analyze", { cost: COSTS.adjust })}
        </Button>
        <div className="grid gap-3 sm:grid-cols-3">
          {(
            ["garment", "silhouette", "neckline", "sleeves", "length"] as const
          ).map((key) => (
            <TextField
              key={key}
              label={t(`brief.${key}`)}
              value={value[key]}
              onChange={(result) => onChange({ ...value, [key]: result })}
            />
          ))}
        </div>
        <TextField
          label={t("brief.details")}
          multiline
          max={1500}
          value={value.details}
          onChange={(details) => onChange({ ...value, details })}
        />
        <TextField
          label={t("brief.uncertainties")}
          multiline
          max={1500}
          value={value.uncertainties}
          onChange={(uncertainties) => onChange({ ...value, uncertainties })}
        />
        <Button
          type="button"
          className="justify-self-start"
          disabled={!value.garment.trim()}
          onClick={onGenerate}
        >
          {t(hasPieces ? "generateNewPattern" : "generatePattern", {
            cost: COSTS.adjust,
          })}
        </Button>
      </fieldset>
    </Section>
  );
}

export function FlatEditor({
  flats,
  busy,
  fromPattern,
  onChange,
  onGenerate,
}: {
  flats: ProductionDraft["flats"];
  busy: boolean;
  fromPattern: boolean;
  onChange: (value: ProductionDraft["flats"]) => void;
  onGenerate: (notes: string) => void;
}) {
  const t = useTranslations("Production");
  const [notes, setNotes] = useState("");
  return (
    <Section title={t("flats")}>
      <p className="text-muted text-ui">
        {t(fromPattern ? "flatHelpTshirt" : "flatHelp")}
      </p>
      <fieldset disabled={busy} className="grid gap-4">
        {!fromPattern && (
          <TextField
            label={t("flatNotes")}
            value={notes}
            multiline
            max={1500}
            onChange={setNotes}
          />
        )}
        <Button
          type="button"
          variant="outline"
          className="justify-self-start"
          onClick={() => onGenerate(notes)}
        >
          {fromPattern
            ? t("generateFlatsFromPattern")
            : t("generateFlats", { cost: COSTS.adjust })}
        </Button>
        {flats && (
          <div className="grid gap-4 sm:grid-cols-2">
            {(["front", "back"] as const).map((side) => (
              <FlatCard
                key={side}
                title={t(side)}
                flat={flats[side]}
                onChange={(flat) => onChange({ ...flats, [side]: flat })}
              />
            ))}
          </div>
        )}
      </fieldset>
    </Section>
  );
}

function FlatCard({
  title,
  flat,
  onChange,
}: {
  title: string;
  flat: TechnicalFlat;
  onChange: (flat: TechnicalFlat) => void;
}) {
  const t = useTranslations("Production");
  return (
    <figure className="rounded-card border-line text-ui grid gap-2 border p-3">
      <figcaption className="font-semibold">{title}</figcaption>
      <svg
        role="img"
        aria-label={title}
        viewBox="0 0 300 300"
        className="text-foreground mx-auto w-full max-w-xs"
      >
        {flat.lines.map((line, index) => (
          <polyline
            key={index}
            points={line.map(({ x, y }) => `${x},${y}`).join(" ")}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        ))}
        {flat.callouts.map(({ x, y }, index) => (
          <g key={index}>
            <circle cx={x} cy={y} r={9} fill="currentColor" />
            <text
              x={x}
              y={y}
              dominantBaseline="central"
              textAnchor="middle"
              className="fill-surface"
              fontSize="10"
            >
              {index + 1}
            </text>
          </g>
        ))}
      </svg>
      {flat.callouts.map((callout, index) => (
        <TextField
          key={index}
          label={t("callout", { number: index + 1 })}
          value={callout.label}
          onChange={(label) =>
            onChange({
              ...flat,
              callouts: flat.callouts.map((entry, i) =>
                i === index ? { ...entry, label } : entry,
              ),
            })
          }
        />
      ))}
    </figure>
  );
}
