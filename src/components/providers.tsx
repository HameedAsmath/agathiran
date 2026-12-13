"use client";

import * as React from "react";
import { ThemeProvider } from "next-themes";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "framer-motion";
import { Toaster } from "sonner";

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = React.useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false },
        },
      }),
  );

  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <QueryClientProvider client={queryClient}>
        {/* Honour the OS "reduce motion" setting for every Framer Motion animation. */}
        <MotionConfig reducedMotion="user">{children}</MotionConfig>
        <Toaster
          position="top-center"
          richColors
          closeButton
          toastOptions={{ duration: 6000, className: "text-base" }}
          containerAriaLabel="Notifications"
        />
      </QueryClientProvider>
    </ThemeProvider>
  );
}
