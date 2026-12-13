import type { Metadata, Viewport } from "next";
import { Fraunces, Hind_Madurai } from "next/font/google";
import { cookies, headers } from "next/headers";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { Providers } from "@/components/providers";
import { ServiceWorkerRegistrar } from "@/components/pwa/sw-registrar";
import { OfflineBanner } from "@/components/pwa/offline-banner";
import { COMFORT_COOKIE } from "@/lib/preferences";
import "./globals.css";

// Hind Madurai covers both Tamil and Latin scripts (same family the v1 app used).
const body = Hind_Madurai({
  subsets: ["tamil", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-body",
  display: "swap",
});

// Warm serif for English headings only (Tamil headings fall back to Hind Madurai).
const heading = Fraunces({
  subsets: ["latin"],
  variable: "--font-heading",
  display: "swap",
  axes: ["SOFT", "opsz"],
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  const site = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  return {
    metadataBase: new URL(site),
    title: { default: t("title"), template: `%s · ${t("trustName")}` },
    description: t("description"),
    applicationName: t("trustName"),
    manifest: "/manifest.webmanifest",
    appleWebApp: { capable: true, title: "Agathiran", statusBarStyle: "default" },
    icons: {
      icon: [{ url: "/icons/icon.svg", type: "image/svg+xml" }],
      apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
    },
    openGraph: { type: "website", siteName: t("trustName"), title: t("title"), description: t("description") },
    formatDetection: { telephone: false },
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbf8f1" },
    { media: "(prefers-color-scheme: dark)", color: "#0f1f1c" },
  ],
  width: "device-width",
  initialScale: 1,
  // Never block pinch-zoom (WCAG 1.4.4).
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const t = await getTranslations("common");
  const comfort = (await cookies()).get(COMFORT_COOKIE)?.value === "large" ? "large" : "normal";

  return (
    <html
      lang={locale}
      data-comfort={comfort}
      className={`${body.variable} ${heading.variable}`}
      suppressHydrationWarning
    >
      <body className="flex min-h-dvh flex-col">
        <a
          href="#main"
          className="sr-only z-[100] rounded-lg bg-primary px-4 py-3 font-semibold text-primary-foreground focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
        >
          {t("skipToContent")}
        </a>
        <NextIntlClientProvider>
          <Providers nonce={(await headers()).get("x-nonce") ?? undefined}>
            <OfflineBanner />
            {children}
            <ServiceWorkerRegistrar />
          </Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
