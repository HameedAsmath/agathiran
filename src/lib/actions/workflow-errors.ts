/** Maps workflow function errors (raised with a short code as the message) to translation keys. */
const KNOWN = [
  "not_active",
  "not_open",
  "verified_only",
  "no_dates",
  "invalid_dates",
  "not_withdrawable",
  "date_full",
  "already_allocated",
  "volunteer_inactive",
  "invalid_transition",
  "not_ready",
  "reason_required",
] as const;

export function workflowErrorKey(error: { code?: string; message?: string } | null): string {
  if (!error) return "generic";
  const hit = KNOWN.find((k) => error.message === k);
  if (hit) return `wf_${hit}`;
  if (error.code === "42501") return "notAllowed";
  if (error.code === "P0002") return "notFound";
  if (error.code === "RL429") return "rateLimited";
  return "generic";
}
