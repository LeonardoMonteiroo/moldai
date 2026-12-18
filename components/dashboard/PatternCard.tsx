"use client";

import { useState } from "react";
import { MoreHorizontalIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { PatternListItem } from "@/lib/api-client";
import { useDashboardStore } from "@/lib/dashboardStore";
import { relativeTime } from "@/lib/format";
import { ConfirmModal } from "@/components/shared/ConfirmModal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { MAX_PATTERN_NAME_LENGTH } from "@/lib/types";

export function PatternCard({
  pattern,
  onOpen,
  list = false,
}: {
  list?: boolean;
  pattern: PatternListItem;
  onOpen: (id: string) => void;
}) {
  const t = useTranslations("PatternCard");
  const tf = useTranslations("Format");
  const tGarment = useTranslations("TechSheetTab");
  const [renaming, setRenaming] = useState(false);
  const [draftName, setDraftName] = useState(pattern.name);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const rename = useDashboardStore((s) => s.rename);
  const remove = useDashboardStore((s) => s.remove);

  const submitRename = (event: React.FormEvent) => {
    event.preventDefault();
    const next = draftName.trim();
    if (next && next !== pattern.name) rename(pattern.id, next);
    setRenaming(false);
  };

  return (
    <div
      className={`border-border rounded-card group hover:border-olive bg-surface relative flex gap-3 border transition-colors ${list ? "items-center p-2" : "flex-col p-3"}`}
    >
      <div className="static">
        <button
          type="button"
          onClick={() => onOpen(pattern.id)}
          aria-label={pattern.name}
          className={`pattern-grid bg-paper rounded-item flex items-center justify-center overflow-hidden after:absolute after:inset-0 ${list ? "h-10 w-14" : "h-[180px] w-full"}`}
        >
          {pattern.garmentType ? (
            <span
              aria-hidden="true"
              className="h-full w-full [&_svg]:h-full [&_svg]:w-full"
              dangerouslySetInnerHTML={{ __html: pattern.thumbnailSvg }}
            />
          ) : (
            <span className="text-muted text-meta">{t("blankLabel")}</span>
          )}
        </button>
        {/* Dashboard.dc.html corners every thumbnail with the garment type.
            Distinct from the pattern-STATE badge CLAUDE.md rules out (there
            is no honest way to derive "exportado"): the type is real, already
            persisted, and already drives this screen's own filter. A blank
            pattern has no type yet, so it carries no chip rather than an
            invented one. */}
        {!list && pattern.garmentType && (
          <Badge
            variant="quiet"
            size="chip"
            className="pointer-events-none absolute top-2 left-2"
          >
            {tGarment(`garmentType.${pattern.garmentType}`)}
          </Badge>
        )}
      </div>
      <div className="flex min-w-0 flex-1 items-start justify-between gap-1">
        {/* min-w-0 so the name can actually shrink inside the flex row --
            without it `truncate` has nothing to truncate against and a long
            name pushes the "⋯" menu off the tile. */}
        <div className="flex min-w-0 flex-col gap-px">
          <span className="text-control truncate font-semibold">
            {pattern.name}
          </span>
          <span className="text-muted text-meta truncate">
            {list &&
              pattern.garmentType &&
              tGarment(`garmentType.${pattern.garmentType}`) + " · "}
            {t("updatedLabel", { when: relativeTime(tf, pattern.updatedAt) })}
          </span>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={t("menuAriaLabel")}
              title={t("menuAriaLabel")}
              className="text-muted-2 relative"
            >
              <MoreHorizontalIcon />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-[150px]">
            <DropdownMenuGroup>
              <DropdownMenuItem
                onSelect={() => {
                  setDraftName(pattern.name);
                  setRenaming(true);
                }}
              >
                {t("renameOption")}
              </DropdownMenuItem>
              <DropdownMenuItem
                variant="destructive"
                onSelect={() => setConfirmingDelete(true)}
              >
                {t("deleteOption")}
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <Dialog open={renaming} onOpenChange={setRenaming}>
        <DialogContent>
          <form onSubmit={submitRename}>
            <DialogHeader>
              <DialogTitle>{t("renameTitle")}</DialogTitle>
            </DialogHeader>
            <Field className="py-4">
              <FieldLabel htmlFor={`rename-${pattern.id}`}>
                {t("renamePrompt")}
              </FieldLabel>
              {/* Same cap the PATCH route enforces, so the field stops you
                  here instead of failing after a round trip. */}
              <Input
                id={`rename-${pattern.id}`}
                value={draftName}
                maxLength={MAX_PATTERN_NAME_LENGTH}
                onChange={(event) => setDraftName(event.target.value)}
              />
            </Field>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setRenaming(false)}
              >
                {t("renameCancelButton")}
              </Button>
              <Button type="submit" size="sm" disabled={!draftName.trim()}>
                {t("renameSaveButton")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {confirmingDelete && (
        <ConfirmModal
          title={t("deleteModalTitle")}
          description={t("deleteModalDescription")}
          confirmLabel={t("deleteConfirmButton")}
          cancelLabel={t("deleteCancelButton")}
          onConfirm={() => {
            setConfirmingDelete(false);
            remove(pattern.id);
          }}
          onCancel={() => setConfirmingDelete(false)}
        />
      )}
    </div>
  );
}
