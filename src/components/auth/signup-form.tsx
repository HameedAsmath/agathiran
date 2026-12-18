"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { MailCheck, Mic } from "lucide-react";
import { toast } from "sonner";
import { resendVerificationAction, signupAction } from "@/app/(auth)/actions";
import { signupSchema, type SignupInput } from "@/lib/validation/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { FormField } from "@/components/ui/form-field";
import { PasswordInput } from "./password-input";
import { FormAlert } from "./auth-card";

export function SignupForm({
  voice,
  next,
}: {
  voice?: boolean;
  next?: string;
}) {
  const t = useTranslations();
  const [formError, setFormError] = React.useState<string | null>(null);
  const router = useRouter();
  const [sentTo, setSentTo] = React.useState<string | null>(null);
  const [resending, setResending] = React.useState(false);
  const headingRef = React.useRef<HTMLHeadingElement>(null);

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<SignupInput>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      fullName: "",
      email: "",
      password: "",
      agree: false as unknown as true,
      next,
    },
  });

  React.useEffect(() => {
    if (sentTo) headingRef.current?.focus();
  }, [sentTo]);

  async function onSubmit(values: SignupInput) {
    setFormError(null);
    try {
      const res = await signupAction(values);
      if (!res.ok) {
        if (res.fieldErrors) {
          for (const [k, v] of Object.entries(res.fieldErrors))
            setError(k as keyof SignupInput, { message: v });
        }
        setFormError(t(`errors.${res.error}`));
        return;
      }
      if (res.redirectTo) {
        // Signed in straight away (no email confirmation): continue to onboarding.
        router.replace(res.redirectTo);
        router.refresh();
        return;
      }
      setSentTo(values.email);
    } catch {
      setFormError(t("errors.network"));
    }
  }

  async function onResend() {
    if (!sentTo) return;
    setResending(true);
    const res = await resendVerificationAction(sentTo);
    setResending(false);
    if (res.ok) toast.success(t("auth.verifyResent"));
    else toast.error(t(`errors.${res.error}`));
  }

  if (sentTo) {
    return (
      <div className="space-y-5 text-center" role="status">
        <MailCheck
          className="mx-auto size-14 text-primary"
          aria-hidden="true"
        />
        <h2
          ref={headingRef}
          tabIndex={-1}
          className="text-2xl font-semibold outline-none"
        >
          {t("auth.verifyTitle")}
        </h2>
        <p className="text-lg">{t("auth.verifyLead", { email: sentTo })}</p>
        <p className="text-muted-foreground">{t("auth.verifyHint")}</p>
        <Button variant="outline" onClick={onResend} loading={resending}>
          {t("auth.verifyResend")}
        </Button>
      </div>
    );
  }

  const err = (key?: string) => (key ? t(`validation.${key}`) : undefined);

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
      {voice ? (
        <FormAlert tone="info">
          <span className="flex items-start gap-2">
            <Mic className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            {t("auth.voiceNote")}
          </span>
        </FormAlert>
      ) : null}
      {formError ? <FormAlert>{formError}</FormAlert> : null}

      <FormField
        id="fullName"
        label={t("auth.fullName")}
        error={err(errors.fullName?.message)}
        required
      >
        {(aria) => (
          <Input {...aria} autoComplete="name" {...register("fullName")} />
        )}
      </FormField>
      <FormField
        id="email"
        label={t("auth.email")}
        hint={t("auth.emailHint")}
        error={err(errors.email?.message)}
        required
      >
        {(aria) => (
          <Input
            {...aria}
            type="email"
            autoComplete="email"
            inputMode="email"
            {...register("email")}
          />
        )}
      </FormField>
      <FormField
        id="password"
        label={t("auth.password")}
        hint={t("auth.passwordHint")}
        error={err(errors.password?.message)}
        required
      >
        {(aria) => (
          <PasswordInput
            {...aria}
            autoComplete="new-password"
            {...register("password")}
          />
        )}
      </FormField>

      <div className="space-y-1.5">
        <div className="flex items-start gap-3">
          <Controller
            control={control}
            name="agree"
            render={({ field }) => (
              <Checkbox
                id="agree"
                className="mt-1"
                checked={field.value === true}
                onCheckedChange={(v) => field.onChange(v === true)}
                aria-invalid={errors.agree ? true : undefined}
                aria-describedby={errors.agree ? "agree-error" : undefined}
              />
            )}
          />
          <label htmlFor="agree" className="text-base">
            {t("auth.agreePrivacy")}{" "}
            <Link
              href="/privacy"
              target="_blank"
              className="font-semibold text-primary underline underline-offset-4"
            >
              {t("footer.privacy")}
            </Link>
          </label>
        </div>
        {errors.agree ? (
          <p
            id="agree-error"
            role="alert"
            className="text-sm font-medium text-destructive"
          >
            {err(errors.agree.message)}
          </p>
        ) : null}
      </div>

      <Button
        type="submit"
        size="lg"
        className="w-full"
        loading={isSubmitting}
        loadingText={t("auth.signingUp")}
      >
        {t("auth.signupButton")}
      </Button>
    </form>
  );
}
