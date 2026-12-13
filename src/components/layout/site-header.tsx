import Link from "next/link";
import { cookies } from "next/headers";
import { getTranslations } from "next-intl/server";
import { LogoMark } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { DisplaySettingsMenu, LanguageToggle } from "./preferences-menu";
import { MobileNav } from "./mobile-nav";
import { UserMenu } from "./user-menu";
import { NotificationBell } from "./notification-bell";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/env";
import { COMFORT_COOKIE } from "@/lib/preferences";

export async function SiteHeader() {
  const t = await getTranslations();
  const comfort = (await cookies()).get(COMFORT_COOKIE)?.value === "large";
  const user = isSupabaseConfigured() ? await getCurrentUser() : null;
  let unread = 0;
  if (user) {
    const { count } = await (await createClient()).from("notifications").select("id", { count: "exact", head: true }).eq("user_id", user.id).is("read_at", null);
    unread = count ?? 0;
  }

  const links = [
    { href: "/#about", label: t("nav.about") },
    { href: "/#how", label: t("nav.howItWorks") },
    { href: "/opportunities", label: t("nav.opportunities") },
    { href: "/#contact", label: t("nav.contact") },
  ];

  return (
    <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur supports-[backdrop-filter]:bg-background/75">
      <div className="container-page flex h-16 items-center gap-3">
        <Link href="/" className="flex min-h-11 min-w-0 items-center gap-2.5 rounded-lg" aria-label={t("meta.trustName")}>
          <LogoMark className="size-9 shrink-0" />
          <span className="flex min-w-0 flex-col leading-tight">
            <span className="truncate font-display text-base font-semibold sm:text-lg">{t("meta.trustName")}</span>
            <span className="hidden whitespace-nowrap text-xs text-muted-foreground 2xl:block">{t("meta.tagline")}</span>
          </span>
        </Link>

        <nav aria-label={t("nav.mainNavigation")} className="ml-4 hidden xl:block">
          <ul className="flex items-center gap-1">
            {links.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  className="inline-flex min-h-11 items-center whitespace-nowrap rounded-lg px-3 font-medium text-foreground/85 hover:bg-secondary hover:text-foreground"
                >
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <LanguageToggle />
          <div className="hidden sm:block">
            <DisplaySettingsMenu comfort={comfort} />
          </div>
          {user ? <NotificationBell userId={user.id} initial={unread} /> : null}
          {user ? (
            <UserMenu name={user.fullName || user.email || ""} isStaff={user.isStaff} />
          ) : (
            <div className="hidden items-center gap-1.5 sm:flex">
              <Button asChild variant="ghost">
                <Link href="/login">{t("nav.login")}</Link>
              </Button>
              <Button asChild>
                <Link href="/signup">{t("nav.signup")}</Link>
              </Button>
            </div>
          )}
          <MobileNav links={links} signedIn={Boolean(user)} isStaff={Boolean(user?.isStaff)} comfort={comfort} />
        </div>
      </div>
    </header>
  );
}
