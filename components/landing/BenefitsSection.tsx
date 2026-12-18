"use client";

import { useTranslations } from "next-intl";
import { Ruler, LayoutList, Layers3, Printer, Move } from "lucide-react";
import { Reveal } from "./reveal";
import styles from "./cad-landing.module.css";

const benefits = [
  { key: "seamCheck", Icon: Ruler },
  { key: "sizeChart", Icon: LayoutList },
  { key: "grading", Icon: Layers3 },
  { key: "export", Icon: Printer },
  { key: "correction", Icon: Move },
] as const;

export function BenefitsSection() {
  const t = useTranslations("Landing");
  return (
    <section className="bg-surface border-border border-t">
      <div className="mx-auto grid max-w-[1160px] gap-8 px-4 py-16 sm:px-6 lg:grid-cols-[1fr_2fr] lg:gap-12">
        <Reveal className="flex flex-col gap-3">
          <p className="text-olive tracking-eyebrow text-xs font-semibold uppercase">
            {t("benefits.eyebrow")}
          </p>
          <h2
            className={`${styles.heading} text-4xl font-semibold text-balance sm:text-5xl`}
          >
            {t("benefits.sectionTitle")}
          </h2>
        </Reveal>
        <div className={`${styles.featureList} grid`}>
          {benefits.map(({ key, Icon }, index) => (
            <Reveal
              key={key}
              delayMs={index * 45}
              className="border-border grid grid-cols-[auto_1fr] items-start gap-4 border-b py-4"
            >
              <Icon aria-hidden className="text-olive shrink-0" size={20} />
              <div className="flex flex-col gap-2">
                <h3 className="text-base font-semibold text-balance">
                  {t(`benefits.${key}.title`)}
                </h3>
                <p className="text-muted-2 text-base text-pretty">
                  {t(`benefits.${key}.body`)}
                </p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
