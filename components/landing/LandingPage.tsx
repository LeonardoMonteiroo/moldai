"use client";

import { MarketingShell } from "./MarketingShell";
import { LandingHero } from "./LandingHero";
import { BenefitsSection } from "./BenefitsSection";
import { StepsSection } from "./StepsSection";
import { CreditsSection } from "./CreditsSection";
import { FaqSection } from "./FaqSection";
import { FinalCtaSection } from "./FinalCtaSection";
import { LandingFooter } from "./LandingFooter";
import { CadAssistantDemo } from "./CadAssistantDemo";
import styles from "./cad-landing.module.css";

export function LandingPage() {
  return (
    <MarketingShell className={styles.landing}>
      <LandingHero />
      <StepsSection />
      <CadAssistantDemo />
      <BenefitsSection />
      <CreditsSection />
      <FaqSection />
      <FinalCtaSection />
      <LandingFooter />
    </MarketingShell>
  );
}
