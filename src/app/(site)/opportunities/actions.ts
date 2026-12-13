"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/session";

const schema = z.object({ requestId: z.uuid(), channel: z.enum(["native", "whatsapp", "copy_link"]) });

/** Records that a signed-in user started a share. Silently ignores anything invalid. */
export async function recordShareAction(requestId: string, channel: string): Promise<void> {
  const user = await getCurrentUser();
  const parsed = schema.safeParse({ requestId, channel });
  if (!user || !parsed.success) return;
  const supabase = await createClient();
  await Promise.all([
    supabase.from("request_share_events").insert({ request_id: parsed.data.requestId, user_id: user.id, channel: parsed.data.channel }),
    supabase.from("user_activity_events").insert({ user_id: user.id, event_type: "request_shared", request_id: parsed.data.requestId }),
  ]);
}
