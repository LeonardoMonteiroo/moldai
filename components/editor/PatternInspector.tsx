"use client";

import { useTranslations } from "next-intl";
import { Layers, SlidersHorizontal, X } from "lucide-react";
import { useEditorStore } from "@/lib/store";
import { distanceCm } from "@/lib/canvas/measure";
import { formatCm } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { OutlineShape } from "@/components/versions/OutlineShape";
import { PieceDetailsPanel } from "./PieceDetailsPanel";

export function PatternInspector({
  width,
  onResize,
  mobileOpen,
  onClose,
}: {
  width: number;
  onResize: (width: number) => void;
  mobileOpen: boolean;
  onClose: () => void;
}) {
  const t = useTranslations("ModelingTools");
  const pattern = useEditorStore((s) => s.pattern);
  const selected = useEditorStore((s) => s.selectedPieceId);
  const select = useEditorStore((s) => s.selectPiece);
  const details = useEditorStore((s) => s.detailsPanelOpen);
  const toggle = useEditorStore((s) => s.toggleDetailsPanel);
  const graduate = useEditorStore((s) => s.graduateSizes);
  const graduating = useEditorStore((s) => s.graduating);
  const measurements = useEditorStore((s) => s.measurements);
  const remove = useEditorStore((s) => s.removeMeasurement);
  const measuring = useEditorStore((s) => s.activeTool === "measure");
  if (!pattern) return null;
  const piece = pattern.pieces.find((p) => p.id === selected);
  return (
    <aside
      aria-label={t("properties")}
      className={`bg-surface border-border max-lg:shadow-modal absolute right-0 z-10 flex flex-col border-l max-lg:inset-x-0 max-lg:bottom-0 max-lg:max-h-[65%] max-lg:border-t lg:top-[53px] lg:bottom-7 lg:w-[var(--inspector-width)] ${mobileOpen ? "" : "max-lg:hidden"}`}
    >
      <div
        role="slider"
        dir="rtl"
        tabIndex={0}
        aria-orientation="horizontal"
        aria-label={t("resize")}
        aria-valuenow={width}
        aria-valuemin={232}
        aria-valuemax={420}
        className="hover:bg-olive/25 focus-visible:bg-olive/30 absolute inset-y-0 -left-1 z-10 hidden w-2 cursor-col-resize touch-none lg:block"
        onPointerDown={(event) =>
          event.currentTarget.setPointerCapture(event.pointerId)
        }
        onPointerMove={(event) => {
          if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
          const right =
            event.currentTarget.parentElement!.getBoundingClientRect().right;
          onResize(
            Math.min(420, Math.max(232, Math.round(right - event.clientX))),
          );
        }}
        onDoubleClick={() => onResize(268)}
        onKeyDown={(event) => {
          const values: Record<string, number> = {
            ArrowLeft: width + 12,
            ArrowUp: width + 12,
            ArrowRight: width - 12,
            ArrowDown: width - 12,
            Home: 232,
            End: 420,
          };
          if (!Object.hasOwn(values, event.key)) return;
          event.preventDefault();
          onResize(Math.min(420, Math.max(232, values[event.key])));
        }}
      />
      <div className="bg-surface-alt border-border flex items-center gap-2 border-b px-3 py-2">
        <SlidersHorizontal size={15} aria-hidden />
        <h2 className="text-ui flex-1 font-semibold">{t("properties")}</h2>
        <Button
          size="icon-xs"
          variant="ghost"
          className="lg:hidden"
          aria-label={t("close")}
          onClick={onClose}
        >
          <X />
        </Button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {measuring && (
          <p className="bg-olive-tint text-olive-dark text-ui p-3">
            {t("measureHint")}
          </p>
        )}
        {piece && details ? (
          <PieceDetailsPanel
            piece={piece}
            pattern={pattern}
            onClose={toggle}
            onGraduate={graduate}
            graduating={graduating}
          />
        ) : (
          <div className="flex flex-col gap-3 p-3">
            <h3 className="text-control truncate font-semibold">
              {pattern.name}
            </h3>
            <dl className="text-ui grid grid-cols-[1fr_auto] gap-2">
              <dt className="text-muted">{t("size")}</dt>
              <dd>{pattern.baseSize}</dd>
              <dt className="text-muted">{t("unit")}</dt>
              <dd>{pattern.unit}</dd>
              <dt className="text-muted">{t("copies")}</dt>
              <dd>{pattern.pieces.reduce((n, p) => n + p.qty, 0)}</dd>
            </dl>
            <p className="text-muted text-meta">{t("selectHint")}</p>
          </div>
        )}
        <h3 className="border-border bg-surface-alt text-ui flex items-center gap-2 border-y px-3 py-2 font-semibold">
          <Layers size={15} aria-hidden />
          {t("pieces")}
          <span className="ml-auto">{pattern.pieces.length}</span>
        </h3>
        <div className="grid gap-1 p-2">
          {pattern.pieces.map((p, i) => (
            <Button
              key={p.id}
              variant={p.id === selected ? "soft" : "ghost"}
              size="sm"
              aria-pressed={p.id === selected}
              className="h-10 min-w-0 justify-start"
              onClick={() => select(p.id === selected && details ? null : p.id)}
            >
              <span className="text-muted text-meta tabular-nums">
                {String(i + 1).padStart(2, "0")}
              </span>
              <svg
                aria-hidden
                className="size-7! shrink-0"
                ref={(svg) => {
                  if (!svg?.getBBox) return;
                  const { x, y, width, height } = svg.getBBox();
                  if (width && height)
                    svg.setAttribute(
                      "viewBox",
                      [x - 3, y - 3, width + 6, height + 6].join(" "),
                    );
                }}
              >
                <OutlineShape
                  outline={p.outline}
                  className="fill-olive-tint stroke-olive"
                  style={{ vectorEffect: "non-scaling-stroke" }}
                />
              </svg>
              <span className="truncate">{p.name}</span>
              <span className="text-muted text-meta ml-auto">{p.qty}×</span>
            </Button>
          ))}
        </div>
        {measurements.length > 0 && (
          <>
            <h3 className="border-border bg-surface-alt text-ui border-y px-3 py-2 font-semibold">
              {t("measurements")}
            </h3>
            {measurements.map(({ id, a, b }, i) => (
              <div
                key={id}
                className="text-ui border-line flex items-center gap-2 border-b px-3 py-1 tabular-nums"
              >
                <span className="text-muted">{i + 1}</span>
                {formatCm(distanceCm(a, b))} cm
                <Button
                  className="ml-auto"
                  variant="ghost"
                  size="icon-xs"
                  aria-label={t("remove", { number: i + 1 })}
                  onClick={() => remove(id)}
                >
                  <X />
                </Button>
              </div>
            ))}
          </>
        )}
      </div>
    </aside>
  );
}
