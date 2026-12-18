import "server-only";
import { createClient } from "@/lib/supabase/server";

/** New (not yet looked at) volunteer offers per request, for badges. Empty for people who can't manage volunteers. */
export async function getNewOfferCounts(): Promise<Map<string, number>> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("new_offer_counts");
  return new Map((data ?? []).map((r) => [r.request_id, r.offers]));
}
