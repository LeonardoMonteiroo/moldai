"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Reveal } from "./reveal";
import { trackClientEvent } from "@/lib/analytics/client";
import styles from "./cad-landing.module.css";

export function FinalCtaSection() {
  const t = useTranslations("Landing");
  return (
    <section className={styles.cta}>
      <Reveal className="mx-auto flex max-w-[1160px] flex-col items-start gap-6 px-4 py-16 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-3">
          <h2 className="max-w-[20ch] text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
            {t("finalCta.title")}
          </h2>
          <p className="max-w-[44ch] text-base text-pretty">
            {t("finalCta.body")}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-start gap-3">
          <Button asChild size="marketing" className="rounded-md">
            <Link
              href="/signup"
              onClick={() =>
                trackClientEvent("landing_cta_clicked", { placement: "final" })
              }
            >
              {t("hero.primaryCta")} <ArrowUpRight aria-hidden />
            </Link>
          </Button>
          <p className="text-sm">{t("finalCta.note")}</p>
        </div>
      </Reveal>
    </section>
  );
}
