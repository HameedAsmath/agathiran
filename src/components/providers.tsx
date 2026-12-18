"use client";

import * as React from "react";
import { ThemeProvider, useTheme } from "next-themes";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "framer-motion";
import { Toaster } from "sonner";
import { NavHistoryTracker } from "@/components/layout/back-button";

export function Providers({
  children,
  nonce,
}: {
  children: React.ReactNode;
  nonce?: string;
}) {
  const [queryClient] = React.useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false },
        },
      }),
  );

  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
      nonce={nonce}
    >
      <QueryClientProvider client={queryClient}>
        {/* Honour the OS "reduce motion" setting for every Framer Motion animation. */}
        <MotionConfig reducedMotion="user">{children}</MotionConfig>
        <NavHistoryTracker />
        <ThemedToaster />
      </QueryClientProvider>
    </ThemeProvider>
  );
}

/** Toasts follow the app's light/dark theme (announced politely to screen readers by sonner). */
function ThemedToaster() {
  const { resolvedTheme } = useTheme();
  return (
    <Toaster
      theme={resolvedTheme === "dark" ? "dark" : "light"}
      position="top-center"
      richColors
      closeButton
      toastOptions={{ duration: 6000, className: "text-base" }}
      containerAriaLabel="Notifications"
    />
  );
}
