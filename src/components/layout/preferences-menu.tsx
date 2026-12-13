"use client";

import * as React from "react";
import { useTranslations, useLocale } from "next-intl";
import { useTheme } from "next-themes";
import { Languages, Monitor, Moon, Sun, Type } from "lucide-react";
import { setComfortAction, setLocaleAction } from "@/app/actions/preferences";
import { localeLabels } from "@/i18n/config";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

/** One-tap language toggle (always visible) — the most common preference. */
export function LanguageToggle({ className }: { className?: string }) {
  const locale = useLocale();
  const t = useTranslations("prefs");
  const [pending, startTransition] = React.useTransition();
  const target = locale === "ta" ? "en" : "ta";
  const label = localeLabels[target].native;

  return (
    <Button
      variant="outline"
      size="sm"
      className={className}
      disabled={pending}
      lang={target}
      aria-label={t("switchTo", { language: label })}
      onClick={() => startTransition(() => setLocaleAction(target))}
    >
      <Languages aria-hidden="true" className="hidden sm:block" />
      <span>{label}</span>
    </Button>
  );
}

const noopSubscribe = () => () => {};

/** Theme + comfort (larger text) settings. */
export function DisplaySettingsMenu({ comfort }: { comfort: boolean }) {
  const t = useTranslations("prefs");
  const { theme, setTheme } = useTheme();
  // true only after hydration (theme is unknown on the server)
  const mounted = React.useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  const [, startTransition] = React.useTransition();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={t("displaySettings")}>
          <Type aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>{t("theme")}</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={mounted ? (theme ?? "system") : "system"} onValueChange={setTheme}>
          <DropdownMenuRadioItem value="light">
            <Sun aria-hidden="true" /> {t("themeLight")}
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="dark">
            <Moon aria-hidden="true" /> {t("themeDark")}
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="system">
            <Monitor aria-hidden="true" /> {t("themeSystem")}
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          role="menuitemcheckbox"
          aria-checked={comfort}
          onSelect={(e) => {
            e.preventDefault();
            startTransition(() => setComfortAction(!comfort));
          }}
        >
          <Type aria-hidden="true" />
          <span className="flex-1">
            <span className="block">{t("comfort")}</span>
            <span className="block text-sm text-muted-foreground">{t("comfortHint")}</span>
          </span>
          <span className="rounded-md bg-secondary px-2 py-0.5 text-sm font-semibold">{comfort ? "✓" : "—"}</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
