import type { Metadata } from "next";
import Link from "next/link";
import { DEMO_NOTICE, SITE_DESCRIPTION, SITE_NAME } from "@/lib/site";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: SITE_NAME, template: `%s · ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col bg-background font-sans text-foreground">
        <p className="sticky top-0 z-10 bg-amber-200 px-4 py-1 text-center text-sm font-medium text-amber-950">
          {DEMO_NOTICE}
        </p>
        <header className="border-b border-border">
          <div className="mx-auto w-full max-w-3xl px-4 py-4">
            <Link href="/" className="font-semibold hover:underline">
              {SITE_NAME}
            </Link>
          </div>
        </header>
        <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
          {children}
        </main>
        <footer className="border-t border-border text-sm text-muted">
          <p className="mx-auto w-full max-w-3xl px-4 py-4">
            Fixwell is a fictional company. This is a working demo lab by Andrei
            Hurjui; all data is made up.
          </p>
        </footer>
      </body>
    </html>
  );
}
