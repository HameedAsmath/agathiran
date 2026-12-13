import { describe, expect, it } from "vitest";
import { buildCsp, createNonce } from "@/lib/security/csp";

describe("content security policy", () => {
  it("allows only nonced scripts in production — no unsafe-inline or eval", () => {
    const csp = buildCsp({ nonce: "abc123", isDev: false, supabaseUrl: "https://proj.supabase.co" });
    const script = csp.split("; ").find((d) => d.startsWith("script-src"))!;
    expect(script).toBe("script-src 'self' 'nonce-abc123' 'strict-dynamic'");
    expect(csp).toContain("connect-src 'self' https://proj.supabase.co wss://proj.supabase.co");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("upgrade-insecure-requests");
  });
  it("uses ws:// for a local http Supabase and allows eval only in development", () => {
    const csp = buildCsp({ nonce: "n", isDev: true, supabaseUrl: "http://127.0.0.1:54321" });
    expect(csp).toContain("ws://127.0.0.1:54321");
    expect(csp).toContain("'unsafe-eval'");
    expect(csp).not.toContain("upgrade-insecure-requests");
  });
  it("ignores malformed URLs and makes unpredictable nonces", () => {
    expect(() => buildCsp({ nonce: "n", isDev: false, supabaseUrl: "not a url" })).not.toThrow();
    const a = createNonce();
    expect(a).toMatch(/^[A-Za-z0-9+/]{22}==$/);
    expect(createNonce()).not.toBe(a);
  });
});
