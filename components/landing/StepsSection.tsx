"use client";

import { useTranslations } from "next-intl";
import { DraftingCompass, PencilRuler, Download } from "lucide-react";
import { Reveal } from "./reveal";
import styles from "./cad-landing.module.css";

const steps = [
  { key: "describe", Icon: DraftingCompass },
  { key: "adjust", Icon: PencilRuler },
  { key: "export", Icon: Download },
] as const;

export function StepsSection() {
  const t = useTranslations("Landing");
  return (
    <section id="how-it-works" className="bg-paper">
      <div className="mx-auto flex max-w-[1160px] flex-col gap-8 px-4 py-16 sm:px-6">
        <Reveal className="flex flex-col gap-2">
          <p className="text-olive tracking-eyebrow text-xs font-semibold uppercase">
            {t("steps.eyebrow")}
          </p>
          <h2
            className={`${styles.heading} text-3xl font-semibold text-balance sm:text-4xl`}
          >
            {t("steps.sectionTitle")}
          </h2>
        </Reveal>
        <ol className={`${styles.workflow} grid md:grid-cols-3`}>
          {steps.map(({ key, Icon }, index) => (
            <li key={key}>
              <Reveal
                className="flex h-full flex-col gap-3 py-6 md:px-6"
                delayMs={index * 60}
              >
                <div className="text-olive-dark flex size-8 items-center justify-start">
                  <Icon aria-hidden size={19} />
                </div>
                <h3 className="text-lg font-semibold text-balance">
                  {t(`steps.${key}.title`)}
                </h3>
                <p className="text-muted-2 text-base text-pretty">
                  {t(`steps.${key}.body`)}
                </p>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
