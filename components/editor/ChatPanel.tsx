"use client";

import { useEffect, useRef, useState } from "react";
import { MessagesSquare } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEditorStore, GENERATION_STEP_COUNT } from "@/lib/store";
import type { PreparedAttachment } from "@/lib/editor/attachment";
import { ChatBubble } from "./ChatBubble";
import { MessageInput } from "./MessageInput";
import { ConflictActions } from "./ConflictActions";
import { COSTS } from "@/lib/types";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";

export function ChatPanel({ floating = false }: { floating?: boolean } = {}) {
  const t = useTranslations("ChatPanel");
  const chat = useEditorStore((s) => s.chat);
  const pieces = useEditorStore((s) => s.pattern?.pieces);
  const hasPieces = Boolean(pieces?.length);
  const conflict = useEditorStore((s) => s.conflict);
  const generationStatus = useEditorStore((s) => s.generationStatus);
  const generationStepIndex = useEditorStore((s) => s.generationStepIndex);
  const lastFailedSend = useEditorStore((s) => s.lastFailedSend);
  const sendMessage = useEditorStore((s) => s.sendMessage);
  const cancelGeneration = useEditorStore((s) => s.cancelGeneration);
  const resolveConflict = useEditorStore((s) => s.resolveConflict);
  const [attachments, setAttachments] = useState<PreparedAttachment[]>([]);
  const listRef = useRef<HTMLDivElement>(null);
  // Was the reader already at the bottom? If they scrolled up to re-read an
  // earlier turn, a generation finishing must not yank them back down.
  const pinnedToBottom = useRef(true);

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const onScroll = () => {
      pinnedToBottom.current =
        el.scrollHeight - el.clientHeight - el.scrollTop < 40;
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const el = listRef.current;
    if (!el || !pinnedToBottom.current) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [chat.length, generationStatus]);

  const isGenerating = generationStatus === "generating";
  const tSteps = useTranslations("GeneratingOverlay");

  return (
    <div
      className={
        floating
          ? "bg-surface flex min-h-0 w-full flex-1 flex-col"
          : "bg-surface border-border flex min-h-0 w-full shrink-0 flex-col border-l lg:order-last lg:w-[clamp(280px,22vw,328px)]"
      }
    >
      {!floating && (
        <h2 className="bg-surface-alt text-ui hidden items-center gap-2 px-4 py-3 font-semibold lg:flex">
          <MessagesSquare aria-hidden size={16} />
          {t("assistant")}
        </h2>
      )}
      <ScrollArea viewportRef={listRef} className="min-h-0 flex-1">
        {/* role="log" + polite: the AI's reply is the whole point of this
            screen, and its arrival was announced nowhere. "log" (rather than
            plain aria-live) tells assistive tech this is an append-only
            thread, so only the new turn is read out, not the whole history. */}
        <div role="log" aria-live="polite" className="flex flex-col gap-5 p-5">
          {!chat.length &&
            !hasPieces &&
            !conflict &&
            generationStatus === "idle" && (
              <div className="py-5">
                <div
                  aria-hidden
                  className={
                    floating
                      ? "hidden"
                      : "drafting-board rounded-item mb-6 h-28 w-full lg:hidden"
                  }
                />
                <h2 className="studio-title">{t("emptyTitle")}</h2>
                <p className="text-muted-2 text-control mt-3 leading-relaxed">
                  {t("emptyHint")}
                </p>
              </div>
            )}
          {!chat.length &&
            hasPieces &&
            !conflict &&
            generationStatus === "idle" && (
              <p className="text-muted-2 text-control leading-relaxed">
                {t("adjustHint")}
              </p>
            )}
          {chat.map((message, i) => (
            <ChatBubble
              key={message.id}
              message={message}
              active={
                i === chat.length - 1 && generationStatus !== "generating"
              }
            />
          ))}
          {conflict && (
            <ConflictActions
              onFix={() => resolveConflict("fix")}
              onIgnore={() => resolveConflict("ignore")}
              // #134: a legacy conflict (no `entries`) was always the
              // armhole/cap case, so it stays fixable; a live one offers
              // "Corrigir manga" only while at least one of its divergences
              // is actually addressed by it.
              fixable={
                conflict.entries
                  ? conflict.entries.some((e) => e.fixable)
                  : true
              }
            />
          )}
          {generationStatus === "error" && (
            // Was a hand-rolled copy of the conflict bubble's classes living
            // outside ChatBubble; it is the same thing, so it is the same
            // primitive. `role="alert"` because a failed generation appearing
            // in the thread announced nothing at all before.
            <Bubble variant="notice">
              <BubbleContent role="alert" className="flex flex-col gap-2">
                <span>{t("generationError")}</span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => lastFailedSend?.()}
                  >
                    {t("generationErrorRetryButton")}
                  </Button>
                  <span className="text-muted-2 text-meta">
                    {t("generationErrorNoCostNote")}
                  </span>
                </div>
              </BubbleContent>
            </Bubble>
          )}
        </div>
      </ScrollArea>

      {/* Editor.dc.html:185: the composer sits on its own warm band, with the
          card inside it white -- the band used to be the same surface as the
          thread above, so the composer had no edge of its own. */}
      <div className="border-border bg-paper flex flex-col gap-3 border-t p-4">
        {isGenerating ? (
          // Editor.dc.html:187-198: one card carrying the step label, the
          // credit cost, the bar, and Cancelar alone on the trailing row.
          // The greyed full-width "Gerar" placeholder that used to sit beside
          // Cancelar is not in the design -- it only restated the state the
          // progress bar above it already shows.
          <div className="border-border rounded-card bg-surface border px-3 py-[11px]">
            <div className="flex items-baseline gap-2">
              <span className="text-muted-2 text-ui">
                {tSteps("steps.stepLabel", {
                  n: generationStepIndex + 1,
                  stage: tSteps("steps.stage" + (generationStepIndex + 1)),
                })}
              </span>
              <div className="flex-1" />
              <span className="text-muted text-meta whitespace-nowrap">
                {t("generatingCost", { cost: COSTS.adjust })}
              </span>
            </div>
            <Progress
              value={Math.min(
                92,
                ((generationStepIndex + 1) / (GENERATION_STEP_COUNT + 0.5)) *
                  100,
              )}
              aria-label={tSteps("steps.stage" + (generationStepIndex + 1))}
              className="mt-[9px] h-[5px] [&>[data-slot=progress-indicator]]:animate-pulse"
            />
            <div className="mt-[11px] flex items-center">
              <div className="flex-1" />
              <Button
                variant="outline"
                size="chrome"
                onClick={cancelGeneration}
                className="text-muted-2 h-8"
              >
                {t("cancelButton")}
              </Button>
            </div>
          </div>
        ) : (
          <MessageInput
            mode={hasPieces ? "adjust" : "create"}
            showExamples={
              !conflict &&
              generationStatus === "idle" &&
              !chat.at(-1)?.questions?.length
            }
            disabled={isGenerating}
            attachments={attachments}
            onAttachmentsChange={setAttachments}
            onSend={(message) => {
              sendMessage(message, {
                // #274: up to MAX_ATTACHMENT_COUNT now, matching the
                // dashboard form's own photo row -- the wire and the store
                // already accepted a list either way.
                images: attachments.length ? attachments : undefined,
              });
              setAttachments([]);
            }}
          />
        )}
      </div>
    </div>
  );
}
