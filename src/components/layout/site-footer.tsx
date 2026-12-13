import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Phone } from "lucide-react";
import { LogoMark } from "@/components/brand/logo";
import { getCoordinators } from "@/lib/site";
import { telLink } from "@/lib/utils";

export async function SiteFooter() {
  const t = await getTranslations();
  const coordinators = getCoordinators();

  return (
    <footer className="mt-auto border-t bg-secondary/50">
      <div className="container-page grid gap-10 py-12 md:grid-cols-[2fr_1fr_1fr]">
        <div className="space-y-3">
          <div className="flex items-center gap-2.5">
            <LogoMark className="size-9" />
            <p className="font-display text-lg font-semibold">{t("meta.trustName")}</p>
          </div>
          <p className="max-w-md text-muted-foreground">{t("footer.about")}</p>
        </div>
        <nav aria-labelledby="footer-links">
          <h2 id="footer-links" className="mb-3 font-sans text-base font-semibold">
            {t("footer.quickLinks")}
          </h2>
          <ul className="space-y-1">
            {[
              { href: "/opportunities", label: t("nav.opportunities") },
              { href: "/#about", label: t("nav.about") },
              { href: "/privacy", label: t("footer.privacy") },
              { href: "/terms", label: t("footer.terms") },
              { href: "/login", label: t("nav.login") },
            ].map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="inline-flex min-h-10 items-center underline-offset-4 hover:underline">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div>
          <h2 className="mb-3 font-sans text-base font-semibold">{t("footer.contact")}</h2>
          <ul className="space-y-1">
            {coordinators.map((c) => (
              <li key={c.phone}>
                <a href={telLink(c.phone)} className="inline-flex min-h-10 items-center gap-2 underline-offset-4 hover:underline">
                  <Phone className="size-4" aria-hidden="true" />
                  {c.name} · +91 {c.phone}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="border-t">
        <p className="container-page py-5 text-sm text-muted-foreground">
          {t("footer.rights", { year: new Date().getFullYear() })}
        </p>
      </div>
    </footer>
  );
}
