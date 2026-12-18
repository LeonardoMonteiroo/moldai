"use client";

import {
  ChevronDownIcon,
  PanelRightIcon,
  MessagesSquare,
  SlidersHorizontal,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { EditorTab } from "@/lib/store";
import { SizeLabel } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { FLOAT_CHROME, FLOAT_CHROME_EDGE } from "./floatChrome";

const TAB_IDS: EditorTab[] = ["pattern2d", "proof3d", "techsheet", "cutplan"];

const TAB_LABEL_KEYS: Record<EditorTab, string> = {
  pattern2d: "tabPattern2d",
  proof3d: "tabProof3d",
  techsheet: "tabTechsheet",
  cutplan: "tabCutplan",
};

function SizeSelector({
  baseSize,
  sizes,
}: {
  baseSize: SizeLabel;
  sizes: SizeLabel[];
}) {
  const t = useTranslations("TabBar");
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="chrome"
          className={cn(FLOAT_CHROME, "rounded-btn text-muted-2 h-8")}
        >
          {t("sizeButton", { size: baseSize })}
          <ChevronDownIcon data-icon="inline-end" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[232px] p-2">
        <div className="flex gap-[5px] px-1 pb-2">
          {sizes.map((size) => (
            <Badge
              key={size}
              variant={size === baseSize ? "accent" : "quiet"}
              size="chip"
            >
              {size}
            </Badge>
          ))}
        </div>
        <Separator />
        <div className="flex flex-col items-start gap-[5px] px-1 pt-2">
          <Badge variant="soon">{t("comingSoonBadge")}</Badge>
          <span className="text-muted text-meta leading-tight">
            {t("sizeChangeNote")}
          </span>
        </div>
      </PopoverContent>
    </Popover>
  );
}

export function TabBar({
  assistantOpen,
  onAssistantChange,
  activeTab,
  baseSize,
  sizes,
  detailsOpen,
  onToggleDetails,
  hasSelectedPiece,
  onExport,
  exportDisabled,
  exportTitle,
}: {
  assistantOpen?: boolean;
  onAssistantChange?: (open: boolean) => void;
  activeTab: EditorTab;
  baseSize: SizeLabel;
  sizes: SizeLabel[];
  detailsOpen: boolean;
  onToggleDetails: () => void;
  hasSelectedPiece: boolean;
  /** Opens ExportModal -- EDCH-02 moved this from Footer.tsx as a Link to the
   *  dedicated /export screen; it now opens the in-editor modal instead
   *  (Editor.dc.html's own "Exportar"). */
  onExport: () => void;
  exportDisabled: boolean;
  exportTitle?: string;
}) {
  const t = useTranslations("TabBar");
  const tools = useTranslations("ModelingTools");
  const tFooter = useTranslations("Footer");
  return (
    <div className="bg-surface border-border absolute inset-x-0 top-0 z-10 flex items-center gap-2 border-b p-2 max-md:flex-wrap max-md:gap-1 max-md:p-1">
      <TabsList
        className={cn(
          FLOAT_CHROME,
          "rounded-btn h-8 max-md:w-full max-md:justify-start max-md:overflow-x-auto max-md:overflow-y-hidden max-md:[&>button]:shrink-0 max-md:[&>button]:px-1 max-md:[&>button]:text-xs",
        )}
      >
        {TAB_IDS.map((id) => (
          <TabsTrigger
            key={id}
            value={id}
            className="data-[state=active]:bg-olive data-[state=active]:text-olive-foreground"
          >
            {t(TAB_LABEL_KEYS[id])}
          </TabsTrigger>
        ))}
      </TabsList>
      <div className="flex-1" />
      {onAssistantChange && (
        <Button
          size="sm"
          className="hidden lg:flex"
          variant="outline"
          onClick={() => onAssistantChange(!assistantOpen)}
        >
          {assistantOpen ? <SlidersHorizontal /> : <MessagesSquare />}
          {assistantOpen ? tools("properties") : tools("assistant")}
        </Button>
      )}
      <SizeSelector baseSize={baseSize} sizes={sizes} />
      {activeTab === "pattern2d" && (
        <Button
          variant={detailsOpen ? "accent" : "outline"}
          size="icon-sm"
          onClick={onToggleDetails}
          disabled={!hasSelectedPiece}
          aria-label={t("pieceDetailsButton")}
          aria-pressed={detailsOpen}
          title={t("pieceDetailsButton")}
          className={cn(
            detailsOpen ? FLOAT_CHROME_EDGE : FLOAT_CHROME,
            "rounded-btn h-8 w-[30px] lg:hidden",
          )}
        >
          <PanelRightIcon />
        </Button>
      )}
      {/* Prova 3D exports nothing -- Editor.dc.html hides the button on that
          tab entirely rather than showing a permanently-disabled one. */}
      {activeTab !== "proof3d" && (
        <Button
          size="chrome"
          onClick={onExport}
          disabled={exportDisabled}
          title={exportTitle}
          // Solid olive per Editor.dc.html:474 (`background: var(--color-olive)`)
          // -- it was an outline button, which lost the design's one clear
          // primary action on the canvas.
          className={cn(FLOAT_CHROME_EDGE, "rounded-btn h-8")}
        >
          {tFooter("exportButton")}
        </Button>
      )}
    </div>
  );
}
