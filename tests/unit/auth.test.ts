import { describe, expect, it } from "vitest";
import { hasRecentAuth, isStaffSessionExpired, lastAuthenticatedAt } from "@/lib/auth/claims";
import { loginSchema, resetSchema, safeNextPath, signupSchema } from "@/lib/validation/auth";
import { authErrorKey } from "@/lib/actions/result";

const now = 1_800_000_000;

describe("safeNextPath (open-redirect protection)", () => {
  it("allows same-site relative paths", () => {
    expect(safeNextPath("/admin/requests?x=1")).toBe("/admin/requests?x=1");
  });
  it.each(["https://evil.com", "//evil.com", "/\\evil.com", "javascript:alert(1)", "", null, undefined, "/ok\r\nSet-Cookie:x"])(
    "rejects %s",
    (value) => {
      expect(safeNextPath(value as string | null | undefined, "/dashboard")).toBe("/dashboard");
    },
  );
});

describe("session claims", () => {
  it("uses the latest amr timestamp", () => {
    expect(
      lastAuthenticatedAt({ sub: "u", iat: 1, amr: [{ method: "password", timestamp: 10 }, { method: "otp", timestamp: 50 }] }),
    ).toBe(50);
  });
  it("never expires volunteer sessions", () => {
    expect(isStaffSessionExpired({ sub: "u", app_staff: false, iat: 0 }, 12, now)).toBe(false);
  });
  it("expires staff sessions after the limit", () => {
    const fresh = { sub: "u", app_staff: true, amr: [{ method: "password", timestamp: now - 3600 }] };
    const stale = { sub: "u", app_staff: true, amr: [{ method: "password", timestamp: now - 13 * 3600 }] };
    expect(isStaffSessionExpired(fresh, 12, now)).toBe(false);
    expect(isStaffSessionExpired(stale, 12, now)).toBe(true);
  });
  it("requires a recent sign-in for sensitive actions", () => {
    expect(hasRecentAuth({ sub: "u", amr: [{ method: "password", timestamp: now - 60 }] }, 15, now)).toBe(true);
    expect(hasRecentAuth({ sub: "u", amr: [{ method: "password", timestamp: now - 3600 }] }, 15, now)).toBe(false);
  });
});

describe("auth validation", () => {
  it("normalises email and requires privacy agreement", () => {
    const ok = signupSchema.safeParse({ fullName: "Priya", email: " Priya@Example.COM ", password: "longenough", agree: true });
    expect(ok.success && ok.data.email).toBe("priya@example.com");
    const noAgree = signupSchema.safeParse({ fullName: "Priya", email: "p@e.com", password: "longenough", agree: false });
    expect(noAgree.success).toBe(false);
  });
  it("rejects short passwords with a translation key", () => {
    const r = signupSchema.safeParse({ fullName: "Priya", email: "p@e.com", password: "short", agree: true });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toBe("passwordShort");
  });
  it("checks password confirmation", () => {
    expect(resetSchema.safeParse({ password: "abcdefgh", confirm: "abcdefgx" }).success).toBe(false);
  });
  it("requires a password on login", () => {
    expect(loginSchema.safeParse({ email: "a@b.co", password: "" }).success).toBe(false);
  });
});

describe("authErrorKey (never leaks raw errors)", () => {
  it("maps known codes", () => {
    expect(authErrorKey({ code: "invalid_credentials" })).toBe("invalidCredentials");
    expect(authErrorKey({ code: "over_email_send_rate_limit" })).toBe("rateLimited");
  });
  it("falls back to a generic key", () => {
    expect(authErrorKey({ code: "something_new", message: "DB exploded at line 42" })).toBe("generic");
  });
});
