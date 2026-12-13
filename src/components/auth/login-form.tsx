"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { loginAction } from "@/app/(auth)/actions";
import { loginSchema, type LoginInput } from "@/lib/validation/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";
import { PasswordInput } from "./password-input";
import { FormAlert } from "./auth-card";

export function LoginForm({ next, notice }: { next?: string; notice?: string }) {
  const t = useTranslations();
  const router = useRouter();
  const [formError, setFormError] = React.useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({ resolver: zodResolver(loginSchema), defaultValues: { email: "", password: "", next } });

  async function onSubmit(values: LoginInput) {
    setFormError(null);
    try {
      const res = await loginAction(values);
      if (!res.ok) {
        if (res.fieldErrors) {
          for (const [k, v] of Object.entries(res.fieldErrors)) setError(k as keyof LoginInput, { message: v });
        }
        setFormError(t(`errors.${res.error}`));
        return;
      }
      toast.success(t("auth.loggedIn"));
      router.replace(res.redirectTo ?? "/dashboard");
      router.refresh();
    } catch {
      setFormError(t("errors.network"));
    }
  }

  const err = (key?: string) => (key ? t(`validation.${key}`) : undefined);

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
      {notice ? <FormAlert tone="info">{notice}</FormAlert> : null}
      {formError ? <FormAlert>{formError}</FormAlert> : null}
      <FormField id="email" label={t("auth.email")} error={err(errors.email?.message)} required>
        {(aria) => <Input {...aria} type="email" autoComplete="email" inputMode="email" {...register("email")} />}
      </FormField>
      <FormField id="password" label={t("auth.password")} error={err(errors.password?.message)} required>
        {(aria) => <PasswordInput {...aria} autoComplete="current-password" {...register("password")} />}
      </FormField>
      <div className="flex justify-end">
        <Link href="/forgot-password" className="inline-flex min-h-10 items-center font-medium text-primary underline-offset-4 hover:underline">
          {t("auth.forgotLink")}
        </Link>
      </div>
      <Button type="submit" size="lg" className="w-full" loading={isSubmitting} loadingText={t("auth.loggingIn")}>
        {t("auth.loginButton")}
      </Button>
    </form>
  );
}
