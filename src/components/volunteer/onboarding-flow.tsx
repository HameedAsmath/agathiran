"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { Keyboard, Mic } from "lucide-react";
import type { ReferenceData } from "@/lib/data/reference";
import type { VolunteerProfileInput } from "@/lib/validation/volunteer";
import { FormAlert } from "@/components/auth/auth-card";
import { OnboardingWizard } from "./onboarding-wizard";
import { VoiceOnboarding } from "./voice-onboarding";
import type { UploadsPanelProps } from "./uploads-panel";

type Mode = "choose" | "voice" | "type";

export function OnboardingFlow({
  initial,
  reference,
  locale,
  uploads,
  draftStep,
  hasDraft,
  startInVoice,
  returnTo,
}: {
  initial: VolunteerProfileInput;
  reference: ReferenceData;
  locale: string;
  uploads: UploadsPanelProps;
  draftStep: number;
  hasDraft: boolean;
  startInVoice: boolean;
  /** Page to go back to when done (the request a visitor came from). */
  returnTo?: string;
}) {
  const t = useTranslations("onboarding");
  const [mode, setMode] = React.useState<Mode>(
    hasDraft ? "type" : startInVoice ? "voice" : "choose",
  );
  const [values, setValues] = React.useState(initial);
  const [fromVoice, setFromVoice] = React.useState(false);
  const [wizardKey, setWizardKey] = React.useState(0);

  if (mode === "choose") {
    return (
      <div className="space-y-4">
        <h2 className="text-xl font-semibold">{t("chooseMode")}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {[
            {
              m: "type" as const,
              icon: Keyboard,
              title: t("typeMode"),
              body: t("typeModeBody"),
            },
            {
              m: "voice" as const,
              icon: Mic,
              title: t("voiceMode"),
              body: t("voiceModeBody"),
            },
          ].map((o) => (
            <button
              key={o.m}
              type="button"
              onClick={() => setMode(o.m)}
              className="flex flex-col items-start gap-3 rounded-2xl border-2 bg-card p-6 text-left transition-colors hover:border-primary hover:bg-primary-soft focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <span className="flex size-14 items-center justify-center rounded-xl bg-primary-soft text-primary">
                <o.icon className="size-7" aria-hidden="true" />
              </span>
              <span className="text-xl font-semibold">{o.title}</span>
              <span className="text-muted-foreground">{o.body}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (mode === "voice") {
    return (
      <VoiceOnboarding
        initial={values}
        reference={reference}
        onSwitchToTyping={() => setMode("type")}
        onDone={(v) => {
          setValues(v);
          setFromVoice(true);
          setWizardKey((k) => k + 1);
          setMode("type");
        }}
      />
    );
  }

  return (
    <div className="space-y-4">
      {hasDraft && !fromVoice ? (
        <FormAlert tone="info">{t("resumeDraft")}</FormAlert>
      ) : null}
      {fromVoice ? (
        <FormAlert tone="success">{t("voiceReview")}</FormAlert>
      ) : null}
      <OnboardingWizard
        key={wizardKey}
        mode="onboarding"
        initial={values}
        startStep={fromVoice ? 0 : draftStep}
        reference={reference}
        locale={locale}
        uploads={uploads}
        returnTo={returnTo}
      />
    </div>
  );
}
