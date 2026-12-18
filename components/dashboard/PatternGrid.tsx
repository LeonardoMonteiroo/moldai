"use client";

import Link from "next/link";
import { useState } from "react";
import { LayoutGrid, List, Upload } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { useDashboardStore, filteredPatterns } from "@/lib/dashboardStore";
import { PatternCard } from "./PatternCard";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TYPES as GARMENT_TYPES } from "@/lib/draft/garment";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";

export function PatternGrid({
  onOpen,
  onNewPattern,
  onAssistedStart,
  creating = false,
  checklistSlot,
}: {
  onOpen: (id: string) => void;
  onNewPattern: () => void;
  onAssistedStart?: () => void;
  creating?: boolean;
  /** The onboarding checklist card, rendered between the heading/search row
   *  and the grid — Dashboard.dc.html's own DOM order, not above it. Owned
   *  by DashboardShell (it knows whether there's a checklist at all); this
   *  component only knows where the slot goes. */
  checklistSlot?: ReactNode;
}) {
  const t = useTranslations("PatternGrid");
  const tGarment = useTranslations("TechSheetTab");
  const patterns = useDashboardStore((s) => s.patterns);
  const search = useDashboardStore((s) => s.search);
  const typeFilter = useDashboardStore((s) => s.typeFilter);
  const setSearch = useDashboardStore((s) => s.setSearch);
  const setTypeFilter = useDashboardStore((s) => s.setTypeFilter);

  const [list, setList] = useState(false);
  const filtered = filteredPatterns({ patterns, search, typeFilter });
  const isTrulyEmpty = patterns.length === 0;
  const hasNoMatches = !isTrulyEmpty && filtered.length === 0;

  return (
    // #114: no ScrollArea of its own -- DashboardShell wraps this together
    // with the summary cards in one scroll region, so an empty/small grid
    // takes its natural height instead of stretching to fill the viewport
    // and shoving the cards to the bottom edge.
    //
    <div className="flex flex-col gap-6 px-4 sm:px-8">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="studio-title max-sm:w-full">
          {t("countLabel", { count: patterns.length })}
        </h1>
        <div className="hidden flex-1 sm:block" />
        <Button
          asChild
          variant="outline"
          size="sm"
          className="h-10 max-sm:flex-1"
        >
          <Link href="/import">
            <Upload aria-hidden />
            {t("importCardLabel")}
          </Link>
        </Button>
        {onAssistedStart && (
          <Button
            variant="outline"
            className="h-10 max-sm:flex-1"
            disabled={creating}
            onClick={onAssistedStart}
          >
            {t("assistedStart")}
          </Button>
        )}
        <Button
          className="h-10 max-sm:flex-1"
          disabled={creating}
          onClick={onNewPattern}
        >
          {t("newPatternButton")}
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={t("searchPlaceholder")}
          className="h-[34px] w-full sm:w-[300px]"
        />
        <Select
          value={typeFilter}
          onValueChange={(value) => setTypeFilter(value as typeof typeFilter)}
        >
          {/* All three controls in this row are 34px in Dashboard.dc.html --
              taller than the 32px `sm` the dialogs use, so the height is set
              here rather than by rescaling the shared size. Without it the
              select and button sat 2px short of the input beside them. */}
          <SelectTrigger
            size="sm"
            className="h-[34px] w-full max-sm:flex-1 sm:w-[150px]"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="all">{t("typeFilterAll")}</SelectItem>
              {GARMENT_TYPES.map((gt) => (
                <SelectItem key={gt} value={gt}>
                  {tGarment(`garmentType.${gt}`)}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        <div className="ml-auto flex gap-1">
          {(
            [
              ["gridView", LayoutGrid],
              ["listView", List],
            ] as const
          ).map(([label, Icon]) => (
            <Button
              key={label}
              size="icon-sm"
              variant={list === (label === "listView") ? "accent" : "outline"}
              aria-pressed={list === (label === "listView")}
              aria-label={t(label)}
              title={t(label)}
              onClick={() => setList(label === "listView")}
            >
              <Icon aria-hidden />
            </Button>
          ))}
        </div>
      </div>

      {checklistSlot}

      {isTrulyEmpty && (
        <Empty className="pattern-grid border-border rounded-card min-h-64 border">
          <EmptyHeader>
            <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
            <EmptyDescription>{t("emptyDescription")}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button disabled={creating} onClick={onNewPattern}>
              {t("emptyAction")}
            </Button>
          </EmptyContent>
        </Empty>
      )}

      {hasNoMatches && (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>{t("noMatchesTitle")}</EmptyTitle>
            <EmptyDescription>{t("noMatchesDescription")}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}

      {!isTrulyEmpty && !hasNoMatches && (
        <div
          className={
            list
              ? "flex flex-col gap-1"
              : "grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4"
          }
        >
          {filtered.map((p) => (
            <PatternCard list={list} key={p.id} pattern={p} onOpen={onOpen} />
          ))}
          {/* Dashboard.dc.html's trailing cell is a second "+ Novo molde"
              opening the same chooser as the toolbar button, not a shortcut
              into one particular way of starting. Importing a .dxf is one of
              the three options inside that chooser now (it was #210's fix to
              make this cell a real control rather than an inert "em breve"
              placeholder; the control is real either way, it just points at
              the chooser the design routes everything through). */}
          <button
            type="button"
            onClick={onNewPattern}
            disabled={creating}
            className={`border-border rounded-card text-muted text-ui hover:bg-surface-alt flex items-center justify-center border border-dashed transition-colors ${list ? "h-12" : "min-h-[196px]"}`}
          >
            {t("newPatternButton")}
          </button>
        </div>
      )}
    </div>
  );
}
