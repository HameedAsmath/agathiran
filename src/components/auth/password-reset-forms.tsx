"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { forgotPasswordAction, resetPasswordAction } from "@/app/(auth)/actions";
import { forgotSchema, resetSchema, type ForgotInput, type ResetInput } from "@/lib/validation/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";
import { PasswordInput } from "./password-input";
import { FormAlert } from "./auth-card";

export function ForgotPasswordForm() {
  const t = useTranslations();
  const [sent, setSent] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotInput>({ resolver: zodResolver(forgotSchema), defaultValues: { email: "" } });

  async function onSubmit(values: ForgotInput) {
    setFormError(null);
    try {
      const res = await forgotPasswordAction(values);
      if (!res.ok) return setFormError(t(`errors.${res.error}`));
      setSent(true);
    } catch {
      setFormError(t("errors.network"));
    }
  }

  if (sent) return <FormAlert tone="success">{t("auth.linkSent")}</FormAlert>;

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
      {formError ? <FormAlert>{formError}</FormAlert> : null}
      <FormField
        id="email"
        label={t("auth.email")}
        error={errors.email?.message ? t(`validation.${errors.email.message}`) : undefined}
        required
      >
        {(aria) => <Input {...aria} type="email" autoComplete="email" inputMode="email" {...register("email")} />}
      </FormField>
      <Button type="submit" size="lg" className="w-full" loading={isSubmitting} loadingText={t("auth.sendingLink")}>
        {t("auth.sendLink")}
      </Button>
    </form>
  );
}

export function ResetPasswordForm() {
  const t = useTranslations();
  const router = useRouter();
  const [formError, setFormError] = React.useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetInput>({ resolver: zodResolver(resetSchema), defaultValues: { password: "", confirm: "" } });

  async function onSubmit(values: ResetInput) {
    setFormError(null);
    try {
      const res = await resetPasswordAction(values);
      if (!res.ok) {
        const key = res.error === "callbackError" ? "auth.callbackError" : `errors.${res.error}`;
        return setFormError(t(key));
      }
      toast.success(t("auth.passwordUpdated"));
      router.replace(res.redirectTo ?? "/dashboard");
      router.refresh();
    } catch {
      setFormError(t("errors.network"));
    }
  }

  const err = (key?: string) => (key ? t(`validation.${key}`) : undefined);

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
      {formError ? <FormAlert>{formError}</FormAlert> : null}
      <FormField id="password" label={t("auth.newPassword")} hint={t("auth.passwordHint")} error={err(errors.password?.message)} required>
        {(aria) => <PasswordInput {...aria} autoComplete="new-password" {...register("password")} />}
      </FormField>
      <FormField id="confirm" label={t("auth.confirmPassword")} error={err(errors.confirm?.message)} required>
        {(aria) => <PasswordInput {...aria} autoComplete="new-password" {...register("confirm")} />}
      </FormField>
      <Button type="submit" size="lg" className="w-full" loading={isSubmitting} loadingText={t("common.saving")}>
        {t("auth.updatePassword")}
      </Button>
    </form>
  );
}
