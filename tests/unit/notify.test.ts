import { describe, expect, it } from "vitest";
import { channelsFor, DEFAULT_PREFS } from "@/lib/notify/channels";
import { renderNotification } from "@/lib/notify/render";

describe("channelsFor", () => {
  it("essential messages email even when optional email is off", () => {
    expect(channelsFor("allocation", { ...DEFAULT_PREFS, email_enabled: false })).toEqual({ email: true, push: true });
  });
  it("topic switches turn a type off completely", () => {
    expect(channelsFor("new_request_nearby", { ...DEFAULT_PREFS, new_requests: false })).toEqual({ email: false, push: false });
  });
  it("push respects the push switch", () => {
    expect(channelsFor("mention", { ...DEFAULT_PREFS, push_enabled: false }).push).toBe(false);
  });
  it("announcements only use the channels the admin chose", () => {
    expect(channelsFor("announcement", DEFAULT_PREFS, ["in_app", "push"])).toEqual({ email: false, push: true });
  });
  it("unknown types never email", () => {
    expect(channelsFor("something_new", DEFAULT_PREFS)).toEqual({ email: false, push: false });
  });
});

describe("renderNotification", () => {
  const dict: Record<string, string> = { "allocation.title": "நீங்கள் தேர்ந்தெடுக்கப்பட்டீர்கள்", "allocation.body": "{request} — உறுதிப்படுத்துங்கள்" };
  const t = (k: string, v?: Record<string, string>) => dict[k].replace("{request}", v?.request ?? "");
  const has = (k: string) => k in dict;
  it("uses the translated template with params", () => {
    expect(renderNotification({ type: "allocation", title: "EN", body: "EN body", params: { request: "Reader" } }, t, has)).toEqual({
      title: "நீங்கள் தேர்ந்தெடுக்கப்பட்டீர்கள்",
      body: "Reader — உறுதிப்படுத்துங்கள்",
    });
  });
  it("keeps admin-written announcements as written", () => {
    expect(renderNotification({ type: "announcement", title: "Camp on Sunday", body: "Details", params: {} }, t, has).title).toBe("Camp on Sunday");
  });
  it("falls back to the stored text for unknown templates", () => {
    expect(renderNotification({ type: "system", title: "Stored", body: "B", params: null }, t, has)).toEqual({ title: "Stored", body: "B" });
  });
});
