import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { notifyLeads } from "@/lib/notify";
import { supabaseServer } from "@/lib/supabase";

export async function GET(request: NextRequest) {
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  // Only the two kinds of link this app sends: sign-up confirmation and password reset.
  const type = request.nextUrl.searchParams.get("type") === "recovery" ? "recovery" : "email";
  if (!tokenHash) redirect("/login?link=invalid");

  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
  if (type === "recovery") redirect(error ? "/login?link=invalid-reset" : "/reset-password");
  if (!error && data.user) {
    // A mail problem must not block sign-up; the person still shows on the Staff accounts page.
    await notifyLeads(data.user.id).catch((reason) =>
      // The reason says which setting is wrong. These logs are only visible to the Vercel team.
      console.error("Could not send the approval email:", reason?.code, reason?.message),
    );
  }
  redirect(error ? "/login?link=invalid" : "/");
}
