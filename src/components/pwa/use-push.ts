"use client";

import * as React from "react";
import { removePushSubscriptionAction, savePushSubscriptionAction } from "@/app/(site)/settings/push-actions";
import { detectDevice, diagnosePush, type Device, type PushStatus } from "@/lib/push/device";

const OFF_HERE = "agt_push_off";

function keyBytes(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/** Private browsing can refuse storage; notifications must still work then. */
export function readFlag(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
export function writeFlag(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* nothing to do */
  }
}

function thisDevice(): Device {
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return detectDevice(navigator.userAgent, navigator.maxTouchPoints ?? 0, standalone);
}

const isSupported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

async function currentSubscription() {
  if (!isSupported()) return null;
  const reg = await navigator.serviceWorker.getRegistration("/");
  return (await reg?.pushManager.getSubscription()) ?? null;
}

/** Made with the key the server signs with today? A subscription from an old key never delivers. */
function sameKey(sub: PushSubscription, vapidKey: string) {
  const used = sub.options?.applicationServerKey;
  if (!used) return true;
  const a = new Uint8Array(used);
  const b = keyBytes(vapidKey);
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

async function connect(vapidKey: string, device: Device, reuse: boolean) {
  if (!(await navigator.serviceWorker.getRegistration("/"))) await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  const reg = await Promise.race([
    navigator.serviceWorker.ready,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error("service worker timeout")), 15_000)),
  ]);
  const save = async (sub: PushSubscription) => {
    const json = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
    const platform = device.os;
    return savePushSubscriptionAction({ endpoint: json.endpoint, keys: json.keys, platform, userAgent: navigator.userAgent.slice(0, 400) });
  };
  const subscribe = () => reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(vapidKey) });

  const old = await reg.pushManager.getSubscription();
  if (old && reuse && sameKey(old, vapidKey) && (await save(old)).ok) return;
  // A fresh address: the old one may have expired or belong to someone who used this phone before.
  if (old) await old.unsubscribe();
  const res = await save(await subscribe());
  if (!res.ok) throw new Error(res.error);
}

/** Stop this device receiving the current person's notifications (turning off, or logging out). */
export async function disconnectPush() {
  const sub = await currentSubscription();
  if (!sub) return;
  await removePushSubscriptionAction(sub.endpoint).catch(() => null);
  await sub.unsubscribe();
}

/**
 * This device's notification status. Permission is only requested when the person taps a
 * button. If permission was already given but the connection is lost, it is repaired quietly.
 */
export function usePush({ vapidKey, endpoints, wanted }: { vapidKey: string | undefined; endpoints: string[]; wanted: boolean }) {
  const [status, setStatus] = React.useState<PushStatus>("checking");
  const [device, setDevice] = React.useState<Device | null>(null);
  const [busy, setBusy] = React.useState(false);
  const known = endpoints.join("\n");
  const repaired = React.useRef(false);

  React.useEffect(() => {
    let cancelled = false;
    const check = async () => {
      const here = thisDevice();
      const supported = isSupported();
      const sub = vapidKey ? await currentSubscription().catch(() => null) : null;
      let next: PushStatus = diagnosePush({
        device: here,
        configured: Boolean(vapidKey),
        supported,
        permission: supported ? Notification.permission : "default",
        subscribed: Boolean(sub && vapidKey && sameKey(sub, vapidKey)),
        knownToServer: Boolean(sub && known.split("\n").includes(sub.endpoint)),
        wanted,
        turnedOffHere: readFlag(OFF_HERE) === "1",
      });
      if (cancelled) return;
      if (next === "repair") {
        // Once per page: the page's own list of devices doesn't refresh after a repair.
        if (!repaired.current) {
          repaired.current = true;
          next = await connect(vapidKey!, here, false).then(
            () => "on" as const,
            () => {
              repaired.current = false;
              return "off" as const;
            },
          );
        } else next = "on";
      }
      if (cancelled) return;
      setDevice(here);
      setStatus(next);
    };
    void check();
    // Coming back from the phone's settings should update the page by itself.
    const onVisible = () => document.visibilityState === "visible" && void check();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [vapidKey, known, wanted]);

  /** Must be called straight from a tap: phones only show the question then. */
  async function turnOn(): Promise<"on" | "blocked" | "dismissed" | "failed"> {
    setBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setStatus(permission === "denied" ? "blocked" : "off");
        return permission === "denied" ? "blocked" : "dismissed";
      }
      await connect(vapidKey!, thisDevice(), true);
      writeFlag(OFF_HERE, null);
      repaired.current = true;
      setStatus("on");
      return "on";
    } catch {
      return "failed";
    } finally {
      setBusy(false);
    }
  }

  async function turnOff() {
    setBusy(true);
    try {
      writeFlag(OFF_HERE, "1");
      await disconnectPush();
      setStatus("off");
    } finally {
      setBusy(false);
    }
  }

  return { status, device, busy, turnOn, turnOff };
}
