"use client";

import { useEffect } from "react";
import "./globals.css";

/**
 * Last-resort error page (the root layout itself failed), so translations and the
 * theme provider are unavailable: the message is shown in both Tamil and English.
 * Never shows the raw error.
 */
export default function GlobalError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error("Root error", error.digest ?? "");
  }, [error]);

  return (
    <html lang="ta">
      <body className="flex min-h-screen items-center justify-center bg-background p-6 text-foreground">
        <title>Agathiran Trust</title>
        <main className="max-w-md space-y-4 text-center">
          <h1 className="text-2xl font-semibold">ஏதோ தவறு நடந்துவிட்டது</h1>
          <p lang="en" className="text-xl font-semibold">
            Something went wrong
          </p>
          <p className="text-lg">சிறிது நேரம் கழித்து மீண்டும் முயற்சிக்கவும்.</p>
          <p lang="en" className="text-lg">
            Please try again in a moment.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => retry()}
              className="min-h-12 rounded-lg bg-primary px-6 text-lg font-semibold text-primary-foreground focus-visible:outline-3 focus-visible:outline-offset-2"
            >
              மீண்டும் முயற்சி · Try again
            </button>
            {/* A full page load on purpose: the root layout failed, so client navigation can't be trusted. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" className="inline-flex min-h-12 items-center rounded-lg border px-6 text-lg font-semibold">
              முகப்பு · Home
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
