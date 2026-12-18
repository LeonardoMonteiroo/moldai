"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Sparkles, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { COSTS } from "@/lib/types";
import { useDashboardStore } from "@/lib/dashboardStore";
import { useEditorStore } from "@/lib/store";

type Message = { role: "user" | "assistant"; content: string };
type Failure = "unavailable" | "noCredits" | "rateLimited";
const maximumLength = 2400;

export function GlobalAssistant() {
  const path = usePathname();
  const [account, setAccount] = useState<string | null>(null);
  const accountRef = useRef<string | null>(null);
  useEffect(() => {
    const ctl = new AbortController();
    const refresh = async () => {
      try {
        const response = await fetch("/api/auth/session", {
          cache: "no-store",
          signal: ctl.signal,
        });
        const session = await response.json();
        const current =
          response.ok && typeof session?.user?.email === "string"
            ? session.user.email
            : null;
        if (!ctl.signal.aborted && accountRef.current !== current) {
          accountRef.current = current;
          setAccount(current);
        }
      } catch {
        // Another navigation or an offline connection can interrupt this check.
      }
    };
    void refresh();
    window.addEventListener("focus", refresh);
    return () => {
      ctl.abort();
      window.removeEventListener("focus", refresh);
    };
  }, [path]);

  const onCad = /^\/pattern\/[^/]+\/?$/.test(path ?? "");
  return account ? <Assistant key={account} hidden={onCad} /> : null;
}

function Assistant({ hidden }: { hidden: boolean }) {
  const t = useTranslations("GlobalAssistant");
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const activeRequest = useRef<AbortController | null>(null);

  useEffect(() => () => activeRequest.current?.abort(), []);
  useEffect(() => {
    if (open && !hidden) input.current?.focus();
  }, [open, hidden]);
  useEffect(() => {
    if (open && log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [messages, open, busy]);

  function close() {
    setOpen(false);
    requestAnimationFrame(() => trigger.current?.focus());
  }

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const question = draft.trim();
    if (!question || activeRequest.current) return;
    const turn: Message = { role: "user", content: question };
    const ctl = new AbortController();
    activeRequest.current = ctl;
    setMessages([...messages, turn]);
    setDraft("");
    setBusy(true);
    setFailure(null);
    try {
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: ctl.signal,
        body: JSON.stringify({ messages: [...messages.slice(-8), turn] }),
      });
      if (!response.ok) {
        setFailure(
          response.status === 402
            ? "noCredits"
            : response.status === 429
              ? "rateLimited"
              : "unavailable",
        );
        setMessages(messages);
        setDraft(question);
        return;
      }
      const result = await response.json();
      if (ctl.signal.aborted) return;
      setMessages([
        ...messages,
        turn,
        { role: "assistant", content: result.reply },
      ]);
      if (typeof result.balance === "number") {
        const balance: number = result.balance;
        useDashboardStore.setState((state) =>
          state.credits ? { credits: { ...state.credits, balance } } : {},
        );
        useEditorStore.setState((state) =>
          state.credits ? { credits: { ...state.credits, balance } } : {},
        );
      }
    } catch {
      if (!ctl.signal.aborted) {
        setFailure("unavailable");
        setMessages(messages);
        setDraft(question);
      }
    } finally {
      activeRequest.current = null;
      if (!ctl.signal.aborted) setBusy(false);
    }
  }

  if (hidden) return null;
  return (
    <div className="pointer-events-none fixed inset-x-3 bottom-3 z-40 flex flex-col items-end sm:right-6 sm:bottom-6 sm:left-auto">
      {open ? (
        <section
          id="global-assistant"
          aria-label={t("title")}
          className="bg-surface border-border pointer-events-auto flex h-[480px] max-h-[calc(100dvh-2rem)] w-full max-w-[380px] flex-col overflow-hidden rounded-2xl border shadow-xl sm:w-[380px]"
        >
          <header className="bg-surface-alt border-border flex items-center gap-2 border-b px-4 py-2">
            <Sparkles aria-hidden="true" size={16} />
            <h2 className="text-control flex-1 font-semibold">{t("title")}</h2>
            <Button
              variant="ghost"
              size="chrome"
              aria-label={t("close")}
              onClick={close}
            >
              <X />
            </Button>
          </header>
          <div
            ref={log}
            role="log"
            aria-label={t("history")}
            className="text-control flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4"
          >
            {!messages.length && <p className="text-muted-2">{t("welcome")}</p>}
            {messages.map((message, index) => (
              <p
                key={index}
                className={
                  message.role === "user"
                    ? "bg-surface-alt self-end rounded-xl px-3 py-2 whitespace-pre-wrap"
                    : "whitespace-pre-wrap"
                }
              >
                <span className="sr-only">{t(message.role)} </span>
                {message.content}
              </p>
            ))}
            {busy && (
              <p role="status" className="text-muted-2">
                {t("working")}
              </p>
            )}
            {failure && (
              <p role="alert" className="text-alert">
                {t(failure)}{" "}
                {failure === "noCredits" && (
                  <Link href="/settings?section=plan" className="underline">
                    {t("viewPlan")}
                  </Link>
                )}
              </p>
            )}
          </div>
          <form
            onSubmit={send}
            className="border-border flex flex-col gap-2 border-t p-3"
          >
            <Textarea
              ref={input}
              onKeyDown={(event) => {
                if (event.key === "Escape") close();
              }}
              aria-label={t("input")}
              placeholder={t("input")}
              maxLength={maximumLength}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              disabled={busy}
            />
            <div className="flex items-center justify-between gap-2">
              <span className="text-meta text-muted-2">
                {t("cost", { cost: COSTS.adjust })}
              </span>
              <Button size="sm" disabled={busy || !draft.trim()} type="submit">
                {t("send")}
              </Button>
            </div>
          </form>
        </section>
      ) : (
        <Button
          ref={trigger}
          className="pointer-events-auto h-11 rounded-full px-5 shadow-lg"
          aria-expanded={false}
          onClick={() => setOpen(true)}
        >
          <Sparkles />
          {t("title")}
        </Button>
      )}
    </div>
  );
}
