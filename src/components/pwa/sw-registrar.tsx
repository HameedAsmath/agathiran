"use client";

import { useEffect } from "react";

/** Registers the service worker after page load (production, or when explicitly enabled in dev). */
export function ServiceWorkerRegistrar() {
  useEffect(() => {
    const enabled = process.env.NODE_ENV === "production" || process.env.NEXT_PUBLIC_ENABLE_SW_IN_DEV === "true";
    if (!enabled || !("serviceWorker" in navigator)) return;
    const register = () => {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
        /* Non-fatal: the site works without the service worker. */
      });
    };
    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });
  }, []);
  return null;
}
