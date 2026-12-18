import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import LoginCard from "@/components/auth/LoginCard";
import { Wordmark } from "@/components/shared/Wordmark";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Login");
  // Public so it renders for an anonymous visitor, but never indexed: a thin
  // auth entry point whose description duplicates the root layout's. Left
  // OUT of robots.txt's disallow list on purpose -- a blocked URL is never
  // fetched, so this directive would never be read. See lib/seo/site.ts.
  return { title: t("heading"), robots: { index: false, follow: true } };
}

export default async function LoginPage() {
  const t = await getTranslations("Login");
  return (
    <div className="studio-entry">
      <div className="my-auto w-full max-w-[380px] px-6 py-10 sm:px-9">
        <Wordmark />
        <h1 className="text-body mt-4 font-semibold">{t("heading")}</h1>
        {/* #235: LoginCard reads useSearchParams() (a failed Google OAuth
            redirect's ?error=) -- Next.js requires that be wrapped in
            Suspense, or the whole card opts out of prerendering. */}
        <Suspense fallback={null}>
          <LoginCard />
        </Suspense>
      </div>
    </div>
  );
}
