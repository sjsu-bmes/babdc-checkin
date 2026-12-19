import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabase";

export async function GET(request: NextRequest) {
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  if (!tokenHash) redirect("/login?link=invalid");

  const supabase = await supabaseServer();
  const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: "email" });
  redirect(error ? "/login?link=invalid" : "/");
}
