"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { Reveal } from "./reveal";
import styles from "./cad-landing.module.css";

export function CadAssistantDemo() {
  const t = useTranslations("Landing.assistant");
  const [adjusted, setAdjusted] = useState(false);
  return (
    <section
      className={`${styles.detail} border-border border-y`}
      aria-labelledby="landing-assistant"
    >
      <div className="mx-auto grid max-w-[1160px] items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2">
        <Reveal className="flex flex-col items-start gap-4">
          <p className="text-olive tracking-eyebrow text-xs font-semibold uppercase">
            {t("eyebrow")}
          </p>
          <h2
            id="landing-assistant"
            className={`${styles.heading} text-4xl font-semibold text-balance sm:text-5xl`}
          >
            {t("title")}
          </h2>
          <p className="text-muted-2 max-w-[42ch] text-lg text-pretty">
            {t("body")}
          </p>
          <blockquote className="border-border bg-surface text-ink flex items-center gap-3 rounded-lg border px-4 py-3 text-sm">
            <Sparkles className="text-olive shrink-0" size={16} aria-hidden />
            {t("example")}
          </blockquote>
        </Reveal>
        <Reveal
          className="border-border bg-surface min-w-0 overflow-hidden rounded-xl border"
          delayMs={80}
        >
          <div className="border-border flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
            <p className="text-olive-dark text-sm font-semibold">
              {t("preview")}
            </p>
            <div
              role="group"
              aria-label={t("comparison")}
              className="bg-surface-alt flex gap-1 rounded-lg p-1"
            >
              {[false, true].map((value) => (
                <button
                  key={String(value)}
                  type="button"
                  aria-pressed={adjusted === value}
                  onClick={() => setAdjusted(value)}
                  className="text-muted-2 aria-pressed:bg-surface aria-pressed:text-olive-dark focus-visible:ring-ring min-h-11 rounded-md px-3 py-2 text-sm font-medium focus-visible:ring-2"
                >
                  {t(value ? "after" : "before")}
                </button>
              ))}
            </div>
          </div>
          <div className={`${styles.board} ${styles.drawing} p-4`}>
            <div
              aria-hidden="true"
              className={styles.pattern}
              data-adjusted={adjusted}
            >
              <div className={styles.widthMark}>
                <span>{adjusted ? 25 : 20} cm</span>
              </div>
              <div className={styles.heightMark}>
                <span>15 cm</span>
              </div>
            </div>
            <p
              role="status"
              className="text-olive-dark text-center text-sm font-semibold"
            >
              {t("dimensions", { width: adjusted ? 25 : 20 })}
            </p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
