"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PLAN_CREDITS, PLAN_PRICE_CENTS, formatBRL } from "@/lib/billing/plans";
import { Reveal } from "./reveal";
import { trackClientEvent } from "@/lib/analytics/client";
import styles from "./cad-landing.module.css";

export function CreditsSection() {
  const t = useTranslations("Landing");
  return (
    <section id="plans" className="bg-surface">
      <div className="mx-auto grid max-w-[1160px] items-center gap-8 px-4 py-16 sm:px-6 lg:grid-cols-[1fr_380px] lg:gap-12">
        <Reveal className="flex flex-col gap-4">
          <p className="text-olive tracking-eyebrow text-xs font-semibold uppercase">
            {t("credits.eyebrow")}
          </p>
          <h2
            className={`${styles.heading} text-4xl font-semibold text-balance sm:text-5xl`}
          >
            {t("credits.title")}
          </h2>
          <p className="text-muted-2 max-w-[54ch] text-base text-pretty">
            {t("credits.body")}
          </p>
          <ul
            aria-label={t("credits.exportLabel")}
            className="flex flex-wrap gap-2"
          >
            {(["pdf", "svg", "dxf"] as const).map((format) => (
              <li
                key={format}
                className="border-border bg-paper text-olive-dark rounded-md border px-3 py-2 text-sm font-medium"
              >
                {t(`credits.cadFormats.${format}`)}
              </li>
            ))}
          </ul>
        </Reveal>
        <Reveal
          className={`${styles.plan} border-border flex flex-col items-start gap-4 border p-6`}
          delayMs={80}
        >
          <p className="text-olive tracking-eyebrow text-xs font-semibold uppercase">
            {t("credits.planEyebrow")}
          </p>
          <p className="text-olive-dark text-base">
            <strong className="text-ink mr-2 text-4xl font-semibold">
              {PLAN_CREDITS.free}
            </strong>
            {t("credits.planUnit")}
          </p>
          <p className="text-olive-dark text-sm text-pretty">
            {t("credits.planNote")}
          </p>
          <Button
            asChild
            variant="outline"
            size="marketing"
            className="rounded-md"
          >
            <Link
              href="/signup"
              onClick={() =>
                trackClientEvent("landing_cta_clicked", {
                  placement: "credits",
                })
              }
            >
              {t("credits.planCta")} <ArrowUpRight aria-hidden />
            </Link>
          </Button>
          <Link
            href="/planos"
            className="text-olive-dark text-sm underline underline-offset-4"
          >
            {t("credits.planUpsell", {
              price: formatBRL(PLAN_PRICE_CENTS.atelier),
              credits: PLAN_CREDITS.atelier,
            })}
          </Link>
        </Reveal>
      </div>
    </section>
  );
}
