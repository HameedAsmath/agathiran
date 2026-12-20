import { describe, expect, it } from "vitest";
import { ALL_ON, detectDevice, diagnosePush, reminderFor, switchedOff } from "@/lib/push/device";
import { channelsFor, DEFAULT_PREFS } from "@/lib/notify/channels";

const UA = {
  iphone: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
  iphoneApp: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148",
  iphoneOld: "Mozilla/5.0 (iPhone; CPU iPhone OS 16_3 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.3 Mobile/15E148 Safari/604.1",
  iphone1610: "Mozilla/5.0 (iPhone; CPU iPhone OS 16_10 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.10 Mobile/15E148 Safari/604.1",
  iphoneInstagram: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/21F79 Instagram 331.0",
  mac: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15",
  android: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36",
  androidWebview: "Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/130.0.0.0 Mobile Safari/537.36 [FB_IAB/FB4A]",
};
const base = { configured: true, supported: true, permission: "default" as const, subscribed: false, knownToServer: false, wanted: true, turnedOffHere: false };
const at = (ua: string, over: Partial<typeof base> | Record<string, unknown> = {}, standalone = false, touch = 5) =>
  diagnosePush({ device: detectDevice(ua, touch, standalone), ...base, ...over });

describe("iPhone", () => {
  it("must be added to the Home Screen first", () => expect(at(UA.iphone)).toBe("ios-install"));
  it("works from the Home Screen icon, which has no Safari in its name", () => expect(at(UA.iphoneApp, {}, true)).toBe("off"));
  it("needs iOS 16.4 (16.10 is newer than 16.4)", () => {
    expect(at(UA.iphoneOld)).toBe("ios-update");
    expect(at(UA.iphone1610)).toBe("ios-install");
    expect(at(UA.iphoneApp, { supported: false }, true)).toBe("ios-update");
  });
  it("can't be set up inside another app", () => expect(at(UA.iphoneInstagram)).toBe("ios-safari"));
  it("recognises an iPad that calls itself a Mac", () => {
    expect(detectDevice(UA.mac, 5, false).os).toBe("ios");
    expect(detectDevice(UA.mac, 0, false).os).toBe("desktop");
  });
});

describe("Android", () => {
  it("can be turned on in Chrome", () => expect(at(UA.android)).toBe("off"));
  it("needs Chrome when opened inside another app", () => expect(at(UA.androidWebview, { supported: false })).toBe("android-chrome"));
});

describe("state of the device", () => {
  it("blocked wins over everything else the person can do here", () => expect(at(UA.android, { permission: "denied" })).toBe("blocked"));
  it("is only on when the server knows this device", () => {
    expect(at(UA.android, { permission: "granted", subscribed: true, knownToServer: true })).toBe("on");
    expect(at(UA.android, { permission: "granted", subscribed: true })).toBe("repair");
    expect(at(UA.android, { permission: "granted" })).toBe("repair");
  });
  it("never reconnects someone who turned it off", () => {
    expect(at(UA.android, { permission: "granted", turnedOffHere: true })).toBe("off");
    expect(at(UA.android, { permission: "granted", subscribed: true, knownToServer: true, wanted: false })).toBe("off");
  });
  it("doesn't blame the phone when our keys are missing", () => expect(at(UA.iphone, { configured: false })).toBe("unavailable"));
});

describe("reminder", () => {
  const phone = detectDevice(UA.android, 5, false);
  const mac = detectDevice(UA.mac, 0, false);
  it("is silent when everything is on", () => expect(reminderFor("on", phone, ALL_ON, true)).toBeNull());
  it("names switched-off topics", () => {
    const prefs = { ...ALL_ON, reminders: false };
    expect(reminderFor("on", phone, prefs, true)).toBe("partial");
    expect(switchedOff(prefs)).toEqual(["reminders"]);
  });
  it("puts the phone's own problem first", () => expect(reminderFor("blocked", phone, { ...ALL_ON, reminders: false }, true)).toBe("blocked"));
  it("on a computer, only asks for a phone when none is connected", () => {
    expect(reminderFor("off", mac, ALL_ON, false)).toBe("desktop");
    expect(reminderFor("off", mac, ALL_ON, true)).toBeNull();
  });
});

it("account approval also reaches the phone", () => expect(channelsFor("account_approved", DEFAULT_PREFS)).toEqual({ email: true, push: true }));
