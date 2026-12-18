"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { ArrowUpRight, Maximize2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Reveal } from "./reveal";
import { trackClientEvent } from "@/lib/analytics/client";
import styles from "./cad-landing.module.css";

export function LandingHero() {
  useEffect(() => {
    trackClientEvent("landing_viewed");
  }, []);
  const t = useTranslations("Landing");

  return (
    <section className={styles.hero}>
      <div className="mx-auto grid max-w-[1280px] min-w-0 gap-8 px-4 pt-12 pb-12 sm:px-8 lg:gap-12 lg:pt-20 lg:pb-16">
        <Reveal className="mx-auto flex max-w-[780px] min-w-0 flex-col items-center gap-4 text-center lg:gap-6">
          <p
            className={`${styles.heroAccent} tracking-eyebrow text-xs font-semibold uppercase`}
          >
            {t("hero.eyebrow")}
          </p>
          <h1
            className={`${styles.heroTitle} max-w-[16ch] text-5xl leading-none font-semibold tracking-tight text-balance sm:text-7xl`}
          >
            {t("hero.title")}
          </h1>
          <p
            className={`${styles.heroMuted} max-w-[53ch] text-base text-pretty sm:text-lg`}
          >
            {t("hero.body")}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button asChild size="marketing" className={styles.heroButton}>
              <Link
                href="/signup"
                onClick={() =>
                  trackClientEvent("landing_cta_clicked", { placement: "hero" })
                }
              >
                {t("hero.primaryCta")} <ArrowUpRight aria-hidden />
              </Link>
            </Button>
            <span className={`${styles.heroMuted} text-sm`}>
              {t("hero.noCardNote")}
            </span>
          </div>
        </Reveal>
        <Reveal className="mx-auto w-full max-w-[950px] min-w-0" delayMs={80}>
          <figure
            className={`${styles.productFrame} min-w-0 overflow-hidden rounded-xl border`}
          >
            <figcaption className="flex min-h-12 items-center justify-between gap-2 px-3 py-2 sm:px-4">
              <span className="min-w-0 flex-1 text-sm font-semibold">
                {t("hero.caption")}
              </span>
              <Dialog>
                <DialogTrigger asChild>
                  <button
                    type="button"
                    className={`${styles.expandButton} flex min-h-11 shrink-0 items-center gap-2 rounded-md px-3 text-sm font-semibold`}
                  >
                    <Maximize2 aria-hidden size={15} />
                    {t("hero.expand")}
                  </button>
                </DialogTrigger>
                <DialogContent className="font-marketing max-h-[90dvh] sm:max-w-[min(94vw,1240px)]">
                  <DialogTitle className="pr-8 text-xl font-semibold">
                    {t("hero.caption")}
                  </DialogTitle>
                  <DialogDescription>{t("hero.zoomHint")}</DialogDescription>
                  <div
                    className="max-h-[67dvh] min-w-0 overflow-auto overscroll-contain"
                    // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the scrollable image must be reachable by keyboard
                    tabIndex={0}
                    role="region"
                    aria-label={t("hero.caption")}
                  >
                    <div className={`${styles.capture} min-w-[850px]`}>
                      {/* eslint-disable-next-line @next/next/no-img-element -- reuse the original capture at full size */}
                      <img
                        src="/landing/hero-cad.png"
                        width={1440}
                        height={940}
                        alt={t("hero.imageAlt")}
                      />
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            </figcaption>
            <div className={styles.capture}>
              {/* eslint-disable-next-line @next/next/no-img-element -- bundled screenshot rendered at its original aspect ratio */}
              <img
                src="/landing/hero-cad.png"
                width={1440}
                height={940}
                alt={t("hero.imageAlt")}
                fetchPriority="high"
              />
            </div>
          </figure>
          <p className={`${styles.heroMuted} pt-3 text-center text-sm`}>
            {t("hero.formats")}
          </p>
        </Reveal>
      </div>
    </section>
  );
}
