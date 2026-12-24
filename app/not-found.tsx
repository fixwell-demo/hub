import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
        Page not found
      </h1>
      <p className="mt-4 text-lg leading-8 text-muted">
        There is nothing at this address.
      </p>
      <Link
        href="/"
        className="mt-2 inline-flex min-h-11 items-center text-accent underline"
      >
        Back to the home page
      </Link>
    </>
  );
}
