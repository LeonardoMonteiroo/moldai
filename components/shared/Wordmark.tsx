import Link from "next/link";
import { DraftingCompass } from "lucide-react";

/**
 * The MoldAI brand lockup. Deliberately has no "use client" directive: it is
 * rendered from client shells (PageHeader) and from the Server Component
 * app/verify/page.tsx alike -- `Link` is safe in both.
 */
export function Wordmark() {
  return (
    <Link
      href="/"
      className="font-display text-title tracking-wordmark inline-flex items-center font-bold no-underline"
    >
      <span
        aria-hidden="true"
        className="text-primary mr-2 grid size-7 shrink-0 place-items-center rounded-md bg-current"
      >
        <DraftingCompass className="size-5 text-white" strokeWidth={1.9} />
      </span>
      Mold<span className="text-olive">AI</span>
    </Link>
  );
}
