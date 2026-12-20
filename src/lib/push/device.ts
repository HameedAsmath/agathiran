/**
 * Works out why phone notifications would or would not reach this device.
 * Pure functions (no browser calls), so every Android and iPhone case is unit-tested.
 */
export type Device = {
  os: "ios" | "android" | "desktop" | "other";
  /** Opened from the Home Screen icon (installed app). */
  standalone: boolean;
  /** Inside another app's built-in browser (Instagram, Facebook…), where notifications can't work. */
  inApp: boolean;
  /** iPhone/iPad version, e.g. 16.4. Null when unknown. */
  iosVersion: number | null;
};

export type PushStatus =
  | "checking"
  | "on"
  | "off" // can be turned on with one tap
  | "repair" // allowed, but this device is not (or no longer) connected: reconnect silently
  | "blocked" // the person or phone said no; only the phone's settings can undo it
  | "ios-install" // iPhone: must be on the Home Screen first
  | "ios-safari" // iPhone, inside another app
  | "ios-update" // iPhone older than iOS 16.4
  | "android-chrome" // Android browser that can't do notifications
  | "unsupported"
  | "unavailable"; // keys missing on our side

export function detectDevice(ua: string, maxTouchPoints: number, standalone: boolean): Device {
  // iPads say "Macintosh"; a Mac has no touch screen.
  const ios = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && maxTouchPoints > 1);
  const android = !ios && /Android/i.test(ua);
  const os = ios ? "ios" : android ? "android" : /Windows|Macintosh|Linux|CrOS/i.test(ua) ? "desktop" : "other";

  const v = ios ? (ua.match(/OS (\d+)[_.](\d+)/) ?? ua.match(/Version\/(\d+)\.(\d+)/)) : null;
  const iosVersion = v ? Number(v[1]) + Number(v[2]) / 100 : null;

  const namedApp = /FBAN|FBAV|FB_IAB|Instagram|\bLine\/|WhatsApp|Snapchat|LinkedInApp|Twitter|GSA\//i.test(ua);
  const webview = (android && /; wv\)/.test(ua)) || (ios && /iPhone|iPad|iPod/i.test(ua) && !/Safari\//.test(ua));
  return { os, standalone, inApp: !standalone && (namedApp || webview), iosVersion };
}

/** 16.4 is stored as 16.04 (major + minor / 100), so 16.10 sorts after 16.4. */
const IOS_PUSH_MIN = 16.04;

export function diagnosePush(x: {
  device: Device;
  /** Our VAPID key is set. */
  configured: boolean;
  /** Service worker, PushManager and Notification all exist. */
  supported: boolean;
  permission: "default" | "granted" | "denied";
  /** This browser holds a subscription made with our current key. */
  subscribed: boolean;
  /** …and the server has it, for the person who is logged in now. */
  knownToServer: boolean;
  /** The person's own "Phone notifications" switch. */
  wanted: boolean;
  /** They pressed "Turn off" on this device. */
  turnedOffHere: boolean;
}): Exclude<PushStatus, "checking"> {
  const { device } = x;
  if (!x.configured) return "unavailable";
  if (device.os === "ios" && !device.standalone) {
    if (device.inApp) return "ios-safari";
    if (device.iosVersion !== null && device.iosVersion < IOS_PUSH_MIN) return "ios-update";
    return "ios-install";
  }
  if (!x.supported) return device.os === "ios" ? "ios-update" : device.os === "android" ? "android-chrome" : "unsupported";
  if (x.permission === "denied") return "blocked";
  if (x.permission === "granted" && x.wanted && !x.turnedOffHere) return x.subscribed && x.knownToServer ? "on" : "repair";
  return "off";
}

/** Everything a person can switch off in Settings. All are on by default. */
export const PREF_KEYS = [
  "push_enabled",
  "email_enabled",
  "new_requests",
  "urgent_requests",
  "reminders",
  "mentions",
  "direct_messages",
  "announcements",
] as const;
export type PrefKey = (typeof PREF_KEYS)[number];
export type NotificationPrefs = Record<PrefKey, boolean>;
export const ALL_ON = Object.fromEntries(PREF_KEYS.map((k) => [k, true])) as NotificationPrefs;
export const switchedOff = (p: NotificationPrefs) => PREF_KEYS.filter((k) => !p[k]);

export type Reminder = "off" | "blocked" | "ios-install" | "ios-safari" | "ios-update" | "android-chrome" | "desktop" | "partial";

/** Which reminder (if any) the front pages should show. */
export function reminderFor(status: PushStatus, device: Device, prefs: NotificationPrefs, hasPhone: boolean): Reminder | null {
  if (status === "checking" || status === "repair" || status === "unavailable") return null;
  const partial = switchedOff(prefs).length ? "partial" : null;
  if (status === "on") return partial;
  // On a computer the goal is the person's phone. If one is connected, the computer doesn't matter.
  if (device.os === "desktop") return hasPhone ? partial : "desktop";
  return status === "unsupported" ? "android-chrome" : status;
}
