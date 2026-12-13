import { describe, expect, it } from "vitest";
import en from "../../messages/en.json";
import ta from "../../messages/ta.json";

type Tree = { [k: string]: string | Tree };

function keys(tree: Tree, prefix = ""): string[] {
  return Object.entries(tree).flatMap(([k, v]) => (typeof v === "string" ? [`${prefix}${k}`] : keys(v, `${prefix}${k}.`)));
}

describe("translations", () => {
  it("Tamil covers every English key", () => {
    const missing = keys(en as Tree).filter((k) => !keys(ta as Tree).includes(k));
    expect(missing).toEqual([]);
  });
  it("Tamil has no keys that English lacks", () => {
    const extra = keys(ta as Tree).filter((k) => !keys(en as Tree).includes(k));
    expect(extra).toEqual([]);
  });
  it("keeps ICU placeholders consistent between languages", () => {
    // Drop plural/select branch bodies ("=0 {...}", "other {...}") before collecting placeholders.
    const placeholders = (s: string) =>
      (s.replace(/(?:=\d+|zero|one|two|few|many|other)\s*\{[^{}]*\}/g, "").match(/\{(\w+)[},]/g) ?? []).sort().join(",");
    const lookup = (tree: Tree, path: string) =>
      path.split(".").reduce<string | Tree | undefined>((node, part) => (typeof node === "object" ? node[part] : undefined), tree);
    for (const key of keys(en as Tree)) {
      const e = lookup(en as Tree, key);
      const t = lookup(ta as Tree, key);
      if (typeof e === "string" && typeof t === "string") {
        expect(placeholders(t), key).toBe(placeholders(e));
      }
    }
  });
});
