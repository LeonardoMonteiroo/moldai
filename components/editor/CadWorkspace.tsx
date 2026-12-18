"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Sparkles, X } from "lucide-react";
import { ChatPanel } from "./ChatPanel";
import { recordChecklistEvent } from "@/lib/api-client";
import { useEditorStore } from "@/lib/store";
import { Button } from "@/components/ui/button";
import type { Pattern, PatternState } from "@/lib/types";
import { SCALE } from "@/lib/draft/core";

type Snapshot = NonNullable<PatternState["cad"]>;
function drawing(pattern: Pattern) {
  return {
    pieces: pattern.pieces,
    sizes: pattern.sizes,
    baseSize: pattern.baseSize,
    scale: SCALE,
    seamAllowanceCm: pattern.spec
      ? (pattern.spec.style.seamAllowanceCm ?? 1)
      : undefined,
  };
}
type CadWindow = Window & {
  currentDrawing: () => Snapshot["document"];
  receiveDrawing: (doc: Snapshot["document"]) => void;
  applyDraft: (seed: ReturnType<typeof drawing>) => void;
  mountCad: (options: {
    name: string;
    initialPrint?: boolean;
    initial: Snapshot["document"] | null;
    seed: ReturnType<typeof drawing>;
    selected: (id: string | null) => void;
    exported: () => void;
    dirty: () => void;
    save: (doc: Snapshot["document"]) => Promise<boolean>;
  }) => Promise<void>;
};

// Only static markup goes into srcDoc. The drawing crosses the boundary as data.
const frameHtml =
  '<!doctype html><html lang="pt-BR" data-mc-theme="moldai"><head><meta charset="utf-8"><link rel="stylesheet" href="/cad/editor.css"><script defer src="/cad/editor.js"></script></head><body><mc-cad-page></mc-cad-page></body></html>';
type Status =
  | "loading"
  | "ready"
  | "saving"
  | "saved"
  | "failed"
  | "conflict"
  | "loadError";
export function CadWorkspace({
  pattern,
  initialPrint,
}: {
  pattern: Pattern;
  initialPrint?: boolean;
}) {
  const t = useTranslations("CadWorkspace");
  const [assistant, setAssistant] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const conflict = useEditorStore((s) => s.conflict);
  const busy = useEditorStore((s) => s.generationStatus === "generating");
  const selectedId = useEditorStore((s) => s.selectedPieceId);
  const hasConversation = useEditorStore(
    (s) => s.chat.length > 0 || !!s.lastFailedSend,
  );
  const bubble = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!assistant) return;
    bubble.current?.querySelector("textarea")?.focus();
    function closeOnEscape(event: KeyboardEvent) {
      if (
        event.key === "Escape" &&
        bubble.current?.contains(event.target as Node)
      )
        setAssistant(false);
    }
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [assistant]);
  const sourceRef = useRef(pattern.version);
  const frame = useRef<HTMLIFrameElement>(null);
  const [status, setStatus] = useState<Status>("loading");

  const dirty = useRef(false);
  const pending = useRef<Snapshot["document"] | null>(null);
  const url = "/api/patterns/" + encodeURIComponent(pattern.id) + "/cad";
  useEffect(() => {
    // Never run the garment generator against a drawing that has not loaded.
    if (useEditorStore.getState().cadSession?.patternId !== pattern.id) {
      useEditorStore.setState({
        cadSession: {
          patternId: pattern.id,
          prepare: async () => {
            throw new Error("CAD loading");
          },
          receive: () => {},
        },
      });
    }
    function guard(event: BeforeUnloadEvent) {
      if (dirty.current) {
        event.preventDefault();
        event.returnValue = true;
      }
    }
    window.addEventListener("beforeunload", guard);
    return () => {
      window.removeEventListener("beforeunload", guard);
      if (useEditorStore.getState().cadSession?.patternId === pattern.id)
        useEditorStore.setState({ cadSession: undefined });
    };
  }, [pattern.id]);

  // First garment generation on an empty table. Subsequent CAD edits arrive
  // as a committed document in the same transaction as the chat response.
  useEffect(() => {
    if (
      !loaded ||
      sourceRef.current === pattern.version ||
      !pattern.pieces.length
    )
      return;
    const target = frame.current?.contentWindow as CadWindow | null;
    if (!target) return;
    sourceRef.current = pattern.version;
    if (!(target.currentDrawing().panels as unknown[]).length)
      target.applyDraft(drawing(pattern));
  }, [loaded, pattern]);

  async function mount() {
    const target = frame.current?.contentWindow as CadWindow | null;
    if (!target) return;
    try {
      const result = await fetch(url, { cache: "no-store" });
      if (!result.ok) throw new Error();
      const saved: Snapshot | null = await result.json();
      if (frame.current?.contentWindow !== target) return;
      let revision = saved?.revision ?? 0;
      const sourceVersion = pattern.version;

      sourceRef.current = sourceVersion;

      let queue = Promise.resolve(true);
      let generation = 0;
      let stale = false;
      await target.mountCad({
        name: pattern.name,
        initialPrint,
        initial: saved?.document ?? null,
        seed: drawing(pattern),
        exported() {
          void recordChecklistEvent("exported").catch(() => {});
        },
        selected(id) {
          useEditorStore.getState().selectPiece(id);
        },
        dirty() {
          generation++;
          dirty.current = true;
          setStatus(stale ? "conflict" : "saving");
        },
        save(document) {
          pending.current = document;
          const change = generation;
          const sourceVersion = sourceRef.current;
          queue = queue.then(async () => {
            if (stale) return false;
            try {
              const response = await fetch(url, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ revision, sourceVersion, document }),
              });
              if (response.status === 409) stale = true;
              if (!response.ok) throw new Error();
              const result = await response.json();
              revision = result.revision;
              if (change === generation && result.pieces) {
                useEditorStore.setState((s) =>
                  s.pattern?.id === pattern.id
                    ? {
                        pattern: {
                          ...s.pattern,
                          pieces: result.pieces,
                          viewBox: result.viewBox,
                          updatedAt: new Date().toISOString(),
                        },
                        measurements: [],
                        cutPlacements: {},
                      }
                    : {},
                );
              }
              if (change === generation) {
                dirty.current = false;
                pending.current = null;
                setStatus("saved");
              }
              return true;
            } catch {
              setStatus(stale ? "conflict" : "failed");
              return false;
            }
          });
          return queue;
        },
      });
      if (frame.current?.contentWindow !== target) return;
      useEditorStore.setState({
        cadSession: {
          patternId: pattern.id,
          async prepare(persistSeed = true) {
            if (stale) throw new Error("Stale CAD");
            if (dirty.current) target.dispatchEvent(new Event("moldai-save"));
            if (!(await queue) || dirty.current) throw new Error("Unsaved CAD");
            if (persistSeed && !revision && pattern.pieces.length) {
              const data = target.currentDrawing();
              const response = await fetch(url, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  revision,
                  sourceVersion: sourceRef.current,
                  document: data,
                }),
              });
              if (!response.ok) throw new Error("CAD unavailable");
              revision = (await response.json()).revision;
            }
            return revision;
          },
          receive(snapshot) {
            if (dirty.current || snapshot.revision !== revision + 1) {
              stale = true;
              pending.current = target.currentDrawing();
              setStatus("conflict");
              return;
            }
            revision = snapshot.revision;
            sourceRef.current = snapshot.sourceVersion;
            target.receiveDrawing(snapshot.document);
            setStatus("saved");
          },
        },
      });
      setLoaded(true);
      setStatus(saved ? "saved" : "ready");
    } catch {
      setStatus("loadError");
    }
  }
  function backup() {
    const blob = new Blob([JSON.stringify(pending.current)], {
      type: "application/json",
    });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = pattern.name + ".cad.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  const error = status === "failed" || status === "conflict";
  const open = assistant || !!conflict;
  const selected = pattern.pieces.find((piece) => piece.id === selectedId);
  return (
    <section
      aria-label={t("title")}
      className="bg-paper text-ink relative flex min-h-0 flex-1 flex-col"
    >
      <div
        className={
          error
            ? "bg-surface border-border flex shrink-0 flex-wrap items-center gap-2 border-b px-3 py-1.5"
            : "sr-only"
        }
      >
        <span role="status" className="text-alert text-meta">
          {t(status)}
        </span>
        {status === "failed" && (
          <Button
            size="chrome"
            onClick={() =>
              frame.current?.contentWindow?.dispatchEvent(
                new Event("moldai-save"),
              )
            }
          >
            {t("retry")}
          </Button>
        )}
        {error && (
          <Button size="chrome" variant="outline" onClick={backup}>
            {t("backup")}
          </Button>
        )}
      </div>
      <div inert={busy} className="relative flex min-h-0 flex-1">
        {status === "loadError" ? (
          <p role="alert" className="text-alert m-auto">
            {t("unavailable")}
          </p>
        ) : (
          <iframe
            ref={frame}
            title={t("title")}
            className="min-h-0 w-full flex-1 border-none"
            srcDoc={frameHtml}
            onLoad={mount}
          />
        )}
      </div>
      <div className="pointer-events-none absolute inset-y-3 right-3 z-30 flex max-w-[calc(100%-24px)] flex-col items-end justify-end gap-3 max-md:bottom-16 lg:right-[254px]">
        <div
          ref={bubble}
          id="cad-assistant"
          hidden={!open}
          style={{
            height:
              hasConversation || conflict || busy
                ? 510
                : pattern.pieces.length
                  ? 316
                  : 408,
          }}
          role="region"
          aria-label={t("ask")}
          className={
            open
              ? "bg-surface border-border pointer-events-auto flex min-h-0 w-[376px] max-w-full flex-col overflow-hidden rounded-2xl border shadow-xl"
              : "hidden"
          }
        >
          <div className="bg-surface-alt border-border flex items-center gap-2 border-b px-4 py-3">
            <Sparkles className="text-ink" size={17} />
            <strong className="text-control">{t("ask")}</strong>
            {selected && (
              <span className="text-meta text-muted-2 truncate">
                {selected.name}
              </span>
            )}
            {!conflict && (
              <Button
                className="ml-auto"
                variant="ghost"
                size="chrome"
                aria-label={t("close")}
                onClick={() => setAssistant(false)}
              >
                <X />
              </Button>
            )}
          </div>
          <ChatPanel floating />
        </div>
        {!open && (
          <Button
            className="pointer-events-auto h-11 rounded-full px-5 shadow-lg"
            disabled={status === "loadError" || status === "conflict"}
            aria-controls="cad-assistant"
            aria-expanded={open}
            onClick={() => setAssistant(true)}
          >
            <Sparkles />
            {busy ? t("working") : t("ask")}
          </Button>
        )}
      </div>
    </section>
  );
}
