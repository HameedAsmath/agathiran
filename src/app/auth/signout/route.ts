import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Clears a session that is cryptographically valid but no longer usable
 * (account deleted, profile missing). Used to break out of redirect loops.
 * GET is safe here: signing out has no harmful side effect for an attacker to exploit.
 */
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  return NextResponse.redirect(new URL("/login?reason=expired", request.nextUrl.origin));
}
