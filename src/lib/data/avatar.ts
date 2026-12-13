import "server-only";
import { createClient } from "@/lib/supabase/server";

/** Short-lived signed URL for a private avatar (bucket is not public). */
export async function getAvatarUrl(path: string | null, expiresIn = 3600): Promise<string | null> {
  if (!path) return null;
  const supabase = await createClient();
  const { data } = await supabase.storage.from("avatars").createSignedUrl(path, expiresIn);
  return data?.signedUrl ?? null;
}
