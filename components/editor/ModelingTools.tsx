"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import {
  ArrowUpDown,
  ChevronDown,
  ChevronsLeft,
  ChevronsRight,
  FileSpreadsheet,
  Grid2X2,
  Layers,
  Maximize,
  MousePointer2,
  Ruler,
  ScanLine,
  Scissors,
  Trash2,
  ZoomIn,
  ZoomOut,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useEditorStore } from "@/lib/store";
import { cn } from "@/lib/utils";

function Section({
  title,
  expanded,
  children,
}: {
  title: string;
  expanded: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(true);
  return (
    <section className="border-border border-t max-lg:contents">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="bg-surface-alt text-muted-2 text-tick flex w-full cursor-pointer items-center justify-between gap-0.5 px-1 py-2 font-semibold max-lg:hidden"
      >
        {title}
        <ChevronDown className={cn("size-3 shrink-0", !open && "-rotate-90")} />
      </button>
      <div
        className={cn(
          "gap-1 p-1 max-lg:flex",
          open ? "lg:grid" : "lg:hidden",
          expanded ? "grid-cols-1" : "grid-cols-2",
        )}
      >
        {children}
      </div>
    </section>
  );
}

export function ModelingTools({
  expanded,
  onExpand,
  scale,
  onZoomIn,
  onZoomOut,
  onFit,
  grid,
  onGrid,
  guides,
  onGuides,
  onInspect,
  onGrade,
  onMeasure,
}: {
  expanded: boolean;
  onExpand: () => void;
  scale: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFit: () => void;
  grid: boolean;
  onGrid: () => void;
  guides: boolean;
  onGuides: () => void;
  onInspect: () => void;
  onGrade: () => void;
  onMeasure: () => void;
}) {
  const t = useTranslations("ModelingTools");
  const zoom = useTranslations("ZoomControls");
  const tabs = useTranslations("TabBar");
  const canvas = useTranslations("CanvasArea");
  const labels = useTranslations("FloatingToolbar");
  const tool = useEditorStore((s) => s.activeTool);
  const setTool = useEditorStore((s) => s.setActiveTool);
  const setTab = useEditorStore((s) => s.setActiveTab);
  const hasMeasurements = useEditorStore((s) => s.measurements.length > 0);
  const clear = useEditorStore((s) => s.clearMeasurements);
  const canInspect = useEditorStore(
    (s) => !s.conflict && s.generationStatus === "idle",
  );
  useEffect(() => {
    function handle(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        event.shiftKey ||
        event.repeat ||
        document.querySelector(
          '[role="dialog"],[role="menu"],[role="listbox"]',
        ) ||
        (event.target instanceof Element &&
          event.target.closest("input,textarea,select,[contenteditable]"))
      )
        return;
      switch (event.key.toLowerCase()) {
        case "v":
          setTool("cursor");
          break;
        case "n":
          if (tool !== "measure") onMeasure();
          break;
        case "d":
          setTab("techsheet");
          break;
        default:
          return;
      }
      event.preventDefault();
    }
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, [onMeasure, setTab, setTool, tool]);

  function action(
    Icon: LucideIcon,
    label: string,
    run: () => void,
    pressed?: boolean,
    key?: string,
  ) {
    return (
      <Button
        type="button"
        size="icon-sm"
        variant={pressed ? "soft" : "ghost"}
        aria-label={label}
        title={key ? label + " (" + key + ")" : label}
        aria-keyshortcuts={key}
        aria-pressed={pressed}
        className={cn(
          "size-9 shrink-0",
          expanded && "lg:h-8 lg:w-full lg:justify-start lg:px-2",
        )}
        onClick={run}
      >
        <Icon className="size-[18px]" strokeWidth={1.65} />
        {expanded && (
          <>
            <span className="text-ui max-lg:hidden">{label}</span>
            {key && (
              <kbd className="text-meta text-muted ml-auto max-lg:hidden">
                {key}
              </kbd>
            )}
          </>
        )}
      </Button>
    );
  }
  return (
    <aside
      aria-label={t("tools")}
      className={cn(
        "bg-surface border-border absolute z-10 overflow-auto max-lg:inset-x-0 max-lg:bottom-0 max-lg:flex max-lg:[scrollbar-width:thin] max-lg:border-t lg:top-[53px] lg:bottom-7 lg:left-0 lg:border-r",
        expanded ? "lg:w-[196px]" : "lg:w-[88px]",
      )}
    >
      <Button
        variant="ghost"
        size="sm"
        className="text-muted w-full justify-end max-lg:hidden"
        aria-expanded={expanded}
        aria-label={expanded ? t("compact") : t("expand")}
        title={expanded ? t("compact") : t("expand")}
        onClick={onExpand}
      >
        {expanded ? (
          <>
            <span className="mr-auto">{t("tools")}</span>
            <ChevronsLeft />
          </>
        ) : (
          <ChevronsRight />
        )}
      </Button>
      <div className="flex gap-1 p-1 lg:flex-col">
        {action(
          MousePointer2,
          t("select"),
          () => setTool("cursor"),
          tool === "cursor",
          "V",
        )}
      </div>
      <Section title={t("modeling")} expanded={expanded}>
        {action(
          Ruler,
          labels("measureTool"),
          onMeasure,
          tool === "measure",
          "N",
        )}
        {action(
          FileSpreadsheet,
          tabs("tabTechsheet"),
          () => setTab("techsheet"),
          undefined,
          "D",
        )}
        {canInspect && action(Layers, t("pieces"), onInspect)}
        {hasMeasurements &&
          action(Trash2, canvas("clearMeasurementsButton"), clear)}
      </Section>
      {canInspect && (
        <Section title={t("grading")} expanded={expanded}>
          {action(ArrowUpDown, t("grade"), onGrade)}
        </Section>
      )}
      <Section title={t("nesting")} expanded={expanded}>
        {action(Scissors, tabs("tabCutplan"), () => setTab("cutplan"))}
      </Section>
      <Section title={t("view")} expanded={expanded}>
        {action(Grid2X2, t("grid"), onGrid, grid)}
        {action(ScanLine, t("guides"), onGuides, guides)}
        {action(ZoomIn, zoom("zoomInTitle"), onZoomIn)}
        {action(ZoomOut, zoom("zoomOutTitle"), onZoomOut)}
        {action(Maximize, zoom("fitTitle"), onFit)}
        <span className="text-meta text-muted flex items-center justify-center tabular-nums">
          {Math.round(scale * 100)}%
        </span>
      </Section>
    </aside>
  );
}
