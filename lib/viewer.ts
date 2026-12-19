import { redirect } from "next/navigation";
import { supabaseServer } from "./supabase";

export type Role = "registration" | "lead" | "advisor";

// The signed-in person and their role. A null role means not approved.
export async function requireViewer() {
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data, error } = await supabase
    .from("staff")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) throw new Error("Could not check your access");

  return { supabase, userId: user.id, email: user.email, role: (data?.role ?? null) as Role | null };
}
