"use client";

import { useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { EditorTab, useEditorStore } from "@/lib/store";
import { useCanvasViewport } from "@/lib/canvas/useCanvasViewport";
import {
  measureSeams,
  measureSeamGraph,
  draftGradedOverlays,
} from "@/lib/draft/engine/facade";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { TabBar } from "./TabBar";
import { ExportModal, exportVariantForTab } from "./ExportModal";
import { GeneratingOverlay } from "./GeneratingOverlay";
import { PatternCanvas } from "./PatternCanvas";
import { ModelingTools } from "./ModelingTools";
import { PatternInspector } from "./PatternInspector";
import { ConflictInfoCard } from "./ConflictInfoCard";
import { TechSheetTab } from "./TechSheetTab";
import { CutPlanTab } from "./CutPlanTab";
import { Proof3DTab } from "./Proof3DTab";

import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";

export function CanvasArea({
  assistantOpen = false,
  onAssistantChange,
}: {
  assistantOpen?: boolean;
  onAssistantChange?: (open: boolean) => void;
}) {
  const [width, setWidth] = useState(268);
  const [expanded, setExpanded] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [showGuides, setShowGuides] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const t = useTranslations("CanvasArea");
  const tData = useTranslations("PatternData");
  // EDCH-02/EDCH-04: exportDisabled/exportDisabledTitle/statusText moved
  // here from the now-deleted Footer.tsx -- same Footer.* keys (see
  // spec.md's Out of Scope: that namespace already backs ExportFormatList
  // on the /export screen too, not 1:1 with a component).
  const tFooter = useTranslations("Footer");
  const pattern = useEditorStore((s) => s.pattern);
  const conflict = useEditorStore((s) => s.conflict);
  const activeTab = useEditorStore((s) => s.activeTab);
  const setActiveTab = useEditorStore((s) => s.setActiveTab);
  const selectedPieceId = useEditorStore((s) => s.selectedPieceId);
  const selectPiece = useEditorStore((s) => s.selectPiece);
  const detailsPanelOpen = useEditorStore((s) => s.detailsPanelOpen);
  const toggleDetailsPanel = useEditorStore((s) => s.toggleDetailsPanel);
  const activeTool = useEditorStore((s) => s.activeTool);
  const setActiveTool = useEditorStore((s) => s.setActiveTool);
  const generationStatus = useEditorStore((s) => s.generationStatus);
  const generationStepIndex = useEditorStore((s) => s.generationStepIndex);
  const cancelGeneration = useEditorStore((s) => s.cancelGeneration);
  const measurements = useEditorStore((s) => s.measurements);
  const addMeasurement = useEditorStore((s) => s.addMeasurement);
  const removeMeasurement = useEditorStore((s) => s.removeMeasurement);
  const [exportModalOpen, setExportModalOpen] = useState(false);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const vbW = pattern?.viewBox?.w;
  const vbH = pattern?.viewBox?.h;
  const natural = useMemo(() => ({ w: vbW ?? 620, h: vbH ?? 380 }), [vbW, vbH]);
  const vp = useCanvasViewport(svgRef, natural);

  // The two seam lengths a conflict is about, re-derived from the pattern's own
  // spec instead of read off ConflictInfo (which only ever carried their
  // difference) — the same client-side re-draft in exact cm that TechSheetTab and
  // CutPlanTab do through buildExportModel. Memoized because this component
  // re-renders on every pan and zoom frame.
  const spec = pattern?.spec;
  const baseMeasurements = pattern?.baseMeasurements;
  const seams = useMemo(() => {
    if (!conflict || !spec || !baseMeasurements) return null;
    try {
      return measureSeams(spec, baseMeasurements, tData);
    } catch {
      // No usable spec: the card and the markers fall back to the difference
      // alone, rather than the whole canvas failing to render.
      return null;
    }
  }, [conflict, spec, baseMeasurements, tData]);

  // #134: the FULL seam graph, re-derived the same way `seams` above always
  // has been (never read off the persisted ConflictInfo, which only ever
  // carries `diffCm` per entry) -- ConflictInfoCard/PatternCanvas match each
  // of `conflict.entries`' own divergences back to its measured lengths here
  // by `key`.
  const seamGraph = useMemo(() => {
    if (!conflict?.entries || !spec || !baseMeasurements) return null;
    try {
      return measureSeamGraph(spec, baseMeasurements, tData);
    } catch {
      return null;
    }
  }, [conflict, spec, baseMeasurements, tData]);

  // #59: the graduation curve for every applied size, drawn dashed over the
  // base -- recomputed here rather than read off the pattern, the same
  // never-persisted-only-derived precedent `seams` above already follows.
  const sizesApplied = pattern?.sizesApplied;
  const gradedOverlays = useMemo(() => {
    if (!spec || !baseMeasurements || !pattern || !sizesApplied?.length) {
      return [];
    }
    try {
      return draftGradedOverlays(
        spec,
        pattern.pieces,
        baseMeasurements,
        pattern.sizeTable,
        sizesApplied,
        tData,
      );
    } catch {
      return [];
    }
  }, [spec, baseMeasurements, pattern, sizesApplied, tData]);

  if (!pattern) return null;
  const isGenerating = generationStatus === "generating";
  const selectedPiece =
    pattern.pieces.find((p) => p.id === selectedPieceId) ?? null;
  const hasPieces = pattern.pieces.length > 0;
  const inspector = hasPieces && generationStatus === "idle" && !conflict;
  function inspect(id?: string) {
    onAssistantChange?.(false);
    setMobileOpen(true);
    if (id) selectPiece(id);
  }

  // Moved from Footer.tsx verbatim (#115/#116/#17 -- see that history):
  // copies-to-cut summed across pieces, not the piece count; one disabled
  // reason per cause; an enabled Exportar is just a link, no title needed.
  const conflictActive = conflict !== null;
  const exportDisabled =
    conflictActive || isGenerating || pattern.pieces.length === 0 || !spec;
  const exportTitle = conflictActive
    ? tFooter("exportDisabledConflictTitle")
    : isGenerating
      ? tFooter("exportDisabledGeneratingTitle")
      : pattern.pieces.length === 0 || !spec
        ? tFooter("exportDisabledBlankTitle")
        : undefined;
  const copyCount = pattern.pieces.reduce((sum, p) => sum + p.qty, 0);
  const statusText = conflictActive
    ? tFooter("statusConflict", { version: pattern.version })
    : isGenerating
      ? tFooter("statusGenerating")
      : tFooter("statusReady", {
          copyCount,
          baseSize: pattern.baseSize,
          unit: pattern.unit,
        });

  const exportVariant = exportVariantForTab(activeTab);

  return (
    <>
      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as EditorTab)}
        className="relative flex min-h-0 min-w-0 flex-1 flex-col gap-0"
      >
        {isGenerating ? (
          <GeneratingOverlay
            stepIndex={generationStepIndex}
            onCancel={cancelGeneration}
          />
        ) : (
          <TabBar
            onAssistantChange={
              onAssistantChange &&
              ((open) => {
                setMobileOpen(false);
                onAssistantChange(open);
              })
            }
            assistantOpen={assistantOpen}
            activeTab={activeTab}
            baseSize={pattern.baseSize}
            sizes={pattern.sizes}
            detailsOpen={mobileOpen && detailsPanelOpen}
            onToggleDetails={() => {
              onAssistantChange?.(false);
              if (!detailsPanelOpen) toggleDetailsPanel();
              setMobileOpen(!mobileOpen || !detailsPanelOpen);
            }}
            hasSelectedPiece={selectedPiece !== null && inspector}
            onExport={() => setExportModalOpen(true)}
            exportDisabled={exportDisabled}
            exportTitle={exportTitle}
          />
        )}

        <TabsContent
          value="pattern2d"
          style={{ "--inspector-width": `${width}px` } as React.CSSProperties}
          className={`bg-surface relative min-h-0 overflow-hidden ${showGrid ? "pattern-grid" : ""}`}
        >
          <div
            className={[
              // EDCH-03: top-[58px] (Editor.dc.html:227) clears the floating
              // tab bar's ~46px height + margin, replacing the old top-[22px]
              // that assumed a flow-reserved static row above the canvas.
              "absolute top-[58px] bottom-[34px] left-[22px] max-lg:bottom-[90px] max-md:top-[86px]",
              hasPieces &&
                !isGenerating &&
                (expanded ? "lg:left-[206px]" : "lg:left-[98px]"),
              inspector && !assistantOpen
                ? "right-[22px] lg:right-[calc(var(--inspector-width)+12px)]"
                : conflict
                  ? "right-[22px] lg:right-[280px]"
                  : "right-[22px]",
            ].join(" ")}
          >
            <PatternCanvas
              pieces={pattern.pieces}
              selectedPieceId={selectedPieceId}
              conflict={conflict}
              dimmed={isGenerating}
              viewport={vp.viewport}
              scale={vp.scale}
              activeTool={activeTool}
              measurements={measurements}
              svgRef={svgRef}
              showGuides={showGuides}
              onSelectPiece={(id) => inspect(id)}
              onWheelZoom={vp.zoomAtScreen}
              onPan={vp.panByScreen}
              screenToUser={vp.screenToUser}
              onAddMeasurement={(a, b) =>
                addMeasurement({ id: crypto.randomUUID(), a, b })
              }
              onRemoveMeasurement={removeMeasurement}
              armholeLenCm={seams?.armholeLenCm}
              sleeveArmholeCm={seams?.sleeveArmholeCm}
              seamGraph={seamGraph}
              gradedOverlays={gradedOverlays}
              foldLabel={tData("foldLabel")}
            />
          </div>
          {!isGenerating && !hasPieces && (
            <Empty className="pointer-events-none absolute inset-0">
              <EmptyHeader>
                <EmptyTitle className="font-display text-muted-2">
                  {t("emptyStateTitle")}
                </EmptyTitle>
                <EmptyDescription className="max-w-[300px]">
                  {t("emptyStateDescription")}
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
          {!isGenerating && hasPieces && activeTool === "measure" && (
            <p
              className={`bg-surface border-border rounded-item shadow-card text-meta text-muted-2 pointer-events-none absolute top-[56px] left-3 max-w-[220px] border px-3 py-2 max-md:top-[86px] ${expanded ? "lg:left-[206px]" : "lg:left-[98px]"}`}
            >
              {t("measurePointerOnlyNote")}
            </p>
          )}
          {!isGenerating && hasPieces && (
            <ModelingTools
              expanded={expanded}
              onExpand={() => setExpanded(!expanded)}
              grid={showGrid}
              onGrid={() => setShowGrid(!showGrid)}
              guides={showGuides}
              onGuides={() => setShowGuides(!showGuides)}
              onInspect={() => {
                selectPiece(null);
                inspect();
              }}
              onGrade={() => {
                setActiveTool("cursor");
                inspect(selectedPiece?.id ?? pattern.pieces[0].id);
              }}
              onMeasure={() => {
                onAssistantChange?.(false);
                setMobileOpen(false);
                setActiveTool(activeTool === "measure" ? "cursor" : "measure");
              }}
              scale={vp.scale}
              onZoomIn={vp.zoomIn}
              onZoomOut={vp.zoomOut}
              onFit={vp.fitToScreen}
            />
          )}
          {!isGenerating && (
            // EDCH-04: the status line moved here from Footer.tsx, as a
            // floating pill at the canvas's bottom-left corner
            // (Editor.dc.html:487-489).
            <div
              role="status"
              className="bg-surface border-border text-muted text-meta absolute inset-x-0 bottom-0 flex h-7 items-center gap-2 border-t px-3 max-lg:inset-x-auto max-lg:bottom-14 max-lg:left-2 max-lg:border"
            >
              {statusText}
            </div>
          )}
          {!isGenerating && conflict && (
            <ConflictInfoCard
              conflict={conflict}
              armholeLenCm={seams?.armholeLenCm}
              sleeveArmholeCm={seams?.sleeveArmholeCm}
              seamGraph={seamGraph}
            />
          )}
          {inspector && !assistantOpen && (
            <PatternInspector
              width={width}
              onResize={setWidth}
              mobileOpen={mobileOpen}
              onClose={() => setMobileOpen(false)}
            />
          )}
        </TabsContent>
        {/* EDCH-03: pt-[58px] on each panel clears the floating tab bar that
          now overlays the top of every tab, not just pattern2d -- the same
          58px PatternCanvas's own inset uses. The tab's own content
          (Proof3DTab/TechSheetTab/CutPlanTab) is out of scope; this is only
          the shared wrapper's clearance. */}
        <TabsContent
          value="proof3d"
          className="flex min-h-0 flex-1 flex-col pt-[58px] max-md:pt-[86px]"
        >
          <Proof3DTab />
        </TabsContent>
        <TabsContent
          value="techsheet"
          className="flex min-h-0 flex-1 flex-col pt-[58px] max-md:pt-[86px]"
        >
          <TechSheetTab pattern={pattern} />
        </TabsContent>
        <TabsContent
          value="cutplan"
          className="flex min-h-0 flex-1 flex-col pt-[58px] max-md:pt-[86px]"
        >
          <CutPlanTab pattern={pattern} />
        </TabsContent>
      </Tabs>
      {exportVariant && (
        <ExportModal
          pattern={pattern}
          variant={exportVariant}
          conflictActive={conflictActive}
          open={exportModalOpen}
          onOpenChange={setExportModalOpen}
        />
      )}
    </>
  );
}
