"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { useEditorStore } from "@/lib/store";
import { relativeTime } from "@/lib/format";
import { AppShell } from "@/components/shared/AppShell";
import { ActionErrorNotice } from "@/components/shared/ActionErrorNotice";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ChatPanel } from "./ChatPanel";
import { CanvasArea } from "./CanvasArea";
import { HeaderActions } from "./HeaderActions";
import { PaywallModal } from "./PaywallModal";

export function EditorShell({
  userEmail,
  patternId,
}: {
  userEmail: string;
  patternId: string;
}) {
  const t = useTranslations("EditorShell");
  const tf = useTranslations("Format");
  const [panel, setPanel] = useState<"chat" | "canvas">("chat");
  const ready = useEditorStore((s) => s.ready);
  const pattern = useEditorStore((s) => s.pattern);
  const credits = useEditorStore((s) => s.credits);
  const conflict = useEditorStore((s) => s.conflict);
  const generationStatus = useEditorStore((s) => s.generationStatus);
  const paywallOpen = useEditorStore((s) => s.paywall.open);
  const error = useEditorStore((s) => s.error);
  const init = useEditorStore((s) => s.init);
  const clearError = useEditorStore((s) => s.clearError);

  useEffect(() => {
    init(patternId);
  }, [init, patternId]);

  // A failed load has to be distinguishable from a slow one. Without this the
  // store's `ready` stayed false forever on a rejected fetch and the loading
  // text below was the permanent end state.
  if (error && !pattern) {
    return (
      <AppShell backHref="/" credits={credits} userEmail={userEmail}>
        <div
          role="alert"
          className="flex flex-1 flex-col items-center justify-center gap-[14px]"
        >
          <p className="text-alert text-control">
            {error === "unauthorized" ? t("sessionExpired") : t("loadError")}
          </p>
          <Button
            variant="outline"
            size="chrome"
            onClick={() => {
              clearError();
              init(patternId);
            }}
          >
            {t("retryButton")}
          </Button>
        </div>
      </AppShell>
    );
  }

  if (!ready || !pattern || !credits) {
    return (
      <AppShell backHref="/" credits={credits} userEmail={userEmail}>
        <div role="status" className="flex min-h-0 flex-1">
          <span className="sr-only">{t("loading")}</span>
          <div className="border-border flex w-full shrink-0 flex-col gap-3 border-r p-4 lg:w-[312px]">
            <Skeleton className="h-6 w-2/3" />
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
          <div className="hidden flex-1 items-center justify-center p-[22px] lg:flex">
            <Skeleton className="h-full max-h-[500px] w-full max-w-[700px]" />
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
      <div
        className={
          paywallOpen
            ? "pointer-events-none flex min-h-0 flex-1 flex-col opacity-30 blur-[1.2px]"
            : "flex min-h-0 flex-1 flex-col"
        }
      >
        <AppShell
          title={pattern.name}
          subtitle={t("savedVersion", {
            // pattern.updatedAt is set by every server response through
            // composeEditorState (lib/api/compose.ts) — the store's `pattern`
            // is typed PatternRecord, so this is a required string once the
            // ready/pattern guard above has passed.
            savedAgo: relativeTime(tf, pattern.updatedAt),
            version: pattern.version,
          })}
          backHref="/"
          credits={credits}
          userEmail={userEmail}
          headerActions={
            <HeaderActions
              pattern={pattern}
              conflictActive={conflict !== null}
              generating={generationStatus === "generating"}
            />
          }
        >
          {/* A notice, not a replacement: the pattern is intact, only the last
              action was not applied. */}
          {error && <ActionErrorNotice onDismiss={clearError} />}
          <div className="border-border grid grid-cols-2 gap-1 border-b p-1 lg:hidden">
            {(["chat", "canvas"] as const).map((id) => (
              <Button
                key={id}
                variant={panel === id ? "accent" : "ghost"}
                aria-pressed={panel === id}
                onClick={() => setPanel(id)}
              >
                {t(id)}
              </Button>
            ))}
          </div>
          {/* Keep both panels mounted to preserve drafts and zoom across switches. */}
          <div className="flex min-h-0 flex-1">
            <div
              className={
                panel === "chat"
                  ? "flex min-h-0 flex-1 lg:contents"
                  : "hidden lg:contents"
              }
            >
              <ChatPanel />
            </div>
            <div
              className={
                panel === "canvas"
                  ? "flex min-h-0 min-w-0 flex-1 lg:contents"
                  : "hidden lg:contents"
              }
            >
              <CanvasArea />
            </div>
          </div>
        </AppShell>
      </div>
      <PaywallModal />
    </div>
  );
}
