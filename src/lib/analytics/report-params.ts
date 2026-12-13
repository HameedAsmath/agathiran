import type { Database } from "@/types/database";

type Level = Database["public"]["Enums"]["engagement_level"];

export const SEGMENTS = [
  "all",
  "active",
  "inactive",
  "recent",
  "never_interested",
  "regular",
  "repeat_withdrawals",
  "accepted",
  "completed",
  "archived",
] as const;
export const LEVELS = ["new", "active", "engaged", "low_engagement", "inactive", "archived"] as const satisfies readonly Level[];
export const REPORT_SORTS = [
  "last_meaningful_desc",
  "last_meaningful_asc",
  "last_login_desc",
  "last_login_asc",
  "completed_desc",
  "interests_desc",
  "withdrawals_desc",
  "joined_desc",
  "name_asc",
] as const;

export type Segment = (typeof SEGMENTS)[number];
export type ReportSort = (typeof REPORT_SORTS)[number];
export type SearchParamsLike = Record<string, string | string[] | undefined>;

export type ReportFilters = {
  q: string;
  segment: Segment;
  levels: Level[];
  districts: number[];
  languages: string[];
  categories: number[];
  tags: string[];
  tagMode: "all" | "any";
  sort: ReportSort;
  page: number;
};

const many = (v: string | string[] | undefined) => (v === undefined ? [] : Array.isArray(v) ? v : [v]).filter(Boolean);
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const ids = (v: string | string[] | undefined) =>
  many(v)
    .map(Number)
    .filter((n) => Number.isInteger(n) && n > 0 && n < 32768)
    .slice(0, 50);

/** Validates untrusted query parameters into report filters (unknown values are dropped). */
export function parseReportFilters(sp: SearchParamsLike): ReportFilters {
  const seg = one(sp.segment);
  const sort = one(sp.sort);
  return {
    q: one(sp.q).slice(0, 80),
    segment: (SEGMENTS as readonly string[]).includes(seg) ? (seg as Segment) : "all",
    levels: many(sp.level).filter((s): s is Level => (LEVELS as readonly string[]).includes(s)),
    districts: ids(sp.district),
    languages: many(sp.lang).filter((s) => /^[a-z]{2,3}$/.test(s)).slice(0, 20),
    categories: ids(sp.category),
    tags: many(sp.tag).filter((s) => /^[0-9a-f-]{36}$/i.test(s)).slice(0, 20),
    tagMode: one(sp.tagMode) === "any" ? "any" : "all",
    sort: (REPORT_SORTS as readonly string[]).includes(sort) ? (sort as ReportSort) : "last_meaningful_desc",
    page: Math.min(10000, Math.max(1, Number(one(sp.page)) || 1)),
  };
}

/** Arguments for the `volunteer_engagement_report` RPC. */
export function reportRpcArgs(f: ReportFilters, limit: number, offset: number) {
  return {
    p_search: f.q || undefined,
    p_segment: f.segment,
    p_levels: f.levels.length ? f.levels : undefined,
    p_districts: f.districts.length ? f.districts : undefined,
    p_languages: f.languages.length ? f.languages : undefined,
    p_categories: f.categories.length ? f.categories : undefined,
    p_tags: f.tags.length ? f.tags : undefined,
    p_tag_mode: f.tagMode,
    p_sort: f.sort,
    p_limit: limit,
    p_offset: offset,
  };
}

/** Analytics page date range: preset days or a custom from/to (IST calendar dates). */
export const RANGE_PRESETS = ["30", "90", "365", "custom"] as const;

export function parseRange(sp: SearchParamsLike, today: string): { preset: string; from: string; to: string } {
  const preset = (RANGE_PRESETS as readonly string[]).includes(one(sp.range)) ? one(sp.range) : "90";
  const iso = /^\d{4}-\d{2}-\d{2}$/;
  if (preset === "custom" && iso.test(one(sp.from)) && iso.test(one(sp.to)) && one(sp.from) <= one(sp.to)) {
    return { preset, from: one(sp.from), to: one(sp.to) };
  }
  const days = preset === "custom" ? 90 : Number(preset);
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - (days - 1));
  return { preset: preset === "custom" ? "90" : preset, from: d.toISOString().slice(0, 10), to: today };
}
