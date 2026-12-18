"use client";

import { useTranslations } from "next-intl";
import { Plus } from "lucide-react";
import { PLAN_CREDITS } from "@/lib/billing/plans";
import { COSTS } from "@/lib/types";
import { FAQ_KEYS } from "@/lib/landing/faq";
import { Reveal } from "./reveal";
import styles from "./cad-landing.module.css";

export function FaqSection() {
  const t = useTranslations("Landing");
  const values = { adjust: COSTS.adjust, credits: PLAN_CREDITS.free };
  return (
    <section id="faq" className="border-border bg-paper border-y">
      <div className="mx-auto grid max-w-[1160px] gap-8 px-4 py-16 sm:px-6 lg:grid-cols-[1fr_2fr] lg:gap-12">
        <Reveal className="flex flex-col gap-3">
          <p className="text-olive tracking-eyebrow text-xs font-semibold uppercase">
            {t("faq.eyebrow")}
          </p>
          <h2
            className={`${styles.heading} text-4xl font-semibold text-balance sm:text-5xl`}
          >
            {t("faq.sectionTitle")}
          </h2>
        </Reveal>
        <div className={styles.featureList}>
          {FAQ_KEYS.map((key) => (
            <details key={key} className="border-border group border-b">
              <summary className="focus-visible:ring-ring flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 py-4 font-semibold focus-visible:ring-2">
                <span>{t(`faq.${key}.question`, values)}</span>
                <Plus
                  aria-hidden
                  size={17}
                  className="text-olive shrink-0 group-open:rotate-45"
                />
              </summary>
              <p className="text-muted-2 max-w-[65ch] pb-4 text-base text-pretty">
                {t(`faq.${key}.answer`, values)}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
