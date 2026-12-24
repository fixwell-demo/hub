import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLink } from "@/components/external-link";
import { formatUtc } from "@/lib/format";
import { getCatalog } from "@/lib/showcase/load";
import { DEMO_NOTICE, SITE_DESCRIPTION, SITE_NAME } from "@/lib/site";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: SITE_NAME, template: `%s · ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  robots: { index: false, follow: false },
};

const COLUMN = "mx-auto w-full max-w-5xl px-4 sm:px-6";

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const { builtAt } = await getCatalog();

  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col bg-background font-sans text-foreground">
        <p className="sticky top-0 z-10 bg-amber-200 px-4 py-1 text-center text-sm font-medium text-amber-950">
          {DEMO_NOTICE}
        </p>
        <header className="border-b border-border bg-surface">
          <div
            className={`${COLUMN} flex flex-wrap items-center justify-between gap-x-4 py-1`}
          >
            <Link
              href="/"
              className="inline-flex min-h-11 items-center font-semibold hover:underline"
            >
              {SITE_NAME}
            </Link>
            <Link
              href="/"
              className="inline-flex min-h-11 items-center text-sm text-accent hover:underline"
            >
              All features
            </Link>
          </div>
        </header>
        <main className={`${COLUMN} flex-1 py-8 sm:py-10`}>{children}</main>
        <footer className="border-t border-border text-sm text-muted">
          <div className={`${COLUMN} py-4`}>
            <p>
              Fixwell is a fictional company. This is a working demo lab by
              Andrei Hurjui; all data is made up.
            </p>
            <p className="mt-1">
              Catalog built <time dateTime={builtAt}>{formatUtc(builtAt)}</time>
            </p>
            <ExternalLink
              href="https://github.com/fixwell-demo"
              className="inline-flex min-h-11 items-center gap-1 text-accent hover:underline"
            >
              Source on GitHub
            </ExternalLink>
          </div>
        </footer>
      </body>
    </html>
  );
}
