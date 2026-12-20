"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Attendee } from "@/lib/attendee";
import { supabaseServer } from "@/lib/supabase";

export type FormState = { message?: string };

function field(form: FormData, name: string) {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const supabase = await supabaseServer();
  const { error } = await supabase.auth.signInWithPassword({
    email: field(form, "email"),
    password: field(form, "password"),
  });
  if (error) return { message: "Could not sign in. Check your details and confirm your email first." };
  redirect("/");
}

export async function signUp(_: FormState, form: FormData): Promise<FormState> {
  const password = field(form, "password");
  if (password.length < 10) return { message: "Use a password of at least 10 characters." };
  const supabase = await supabaseServer();
  const { error } = await supabase.auth.signUp({ email: field(form, "email"), password });
  if (error) return { message: "Could not create the account. Try again in a few minutes." };
  return { message: "Check your email and open the confirmation link. A lead then has to approve you." };
}

// Always gives the same answer, so nobody can use this to find out who has an account.
export async function requestReset(_: FormState, form: FormData): Promise<FormState> {
  const email = field(form, "email").trim();
  if (email) {
    const supabase = await supabaseServer();
    const { error } = await supabase.auth.resetPasswordForEmail(email);
    if (error) console.error("Could not start a password reset:", error.code);
  }
  return { message: "If that email has an account, a reset link is on its way. It can take a few minutes. Check your spam folder." };
}

// The reset link signed the person in, so this only changes the password for that session.
export async function setNewPassword(_: FormState, form: FormData): Promise<FormState> {
  const password = field(form, "password");
  if (password.length < 10) return { message: "Use a password of at least 10 characters." };
  if (password !== field(form, "confirm")) return { message: "The two passwords do not match." };
  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { message: "This reset link has expired. Ask for a new one." };
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { message: "Could not change the password. Pick a different one, or ask for a new link." };
  redirect("/?note=password");
}

export async function signOut() {
  const supabase = await supabaseServer();
  await supabase.auth.signOut();
  redirect("/login");
}

export type SearchState = { query: string; results?: Attendee[]; failed?: boolean };

// A form post, so names and emails never appear in the address bar or server logs.
export async function search(_: SearchState, form: FormData): Promise<SearchState> {
  const query = field(form, "query").trim();
  if (query.length < 2) return { query };
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc("search_attendees", { query });
  if (error) return { query, failed: true };
  return { query, results: data as Attendee[] };
}

// The database refuses these unless the caller is a lead.
export async function setRole(form: FormData) {
  const supabase = await supabaseServer();
  const { error } = await supabase.rpc("set_staff_role", {
    target: field(form, "userId"),
    new_role: field(form, "role") || null,
  });
  if (error) redirect("/accounts?failed=1");
  revalidatePath("/accounts");
  redirect("/accounts");
}

export async function rejectAccount(form: FormData) {
  const supabase = await supabaseServer();
  const { error } = await supabase.rpc("reject_account", { target: field(form, "userId") });
  if (error) redirect("/accounts?failed=1");
  revalidatePath("/accounts");
  redirect("/accounts");
}

// The database refuses this unless the caller is approved staff.
export async function setAttendance(form: FormData) {
  const supabase = await supabaseServer();
  const id = field(form, "id");
  const done = field(form, "done") === "true";
  const { data, error } = await supabase.rpc("set_attendance", {
    target: id,
    step: field(form, "step"),
    done,
  });
  const path = `/attendees/${encodeURIComponent(id)}`;
  if (error) redirect(`${path}?note=failed`);
  revalidatePath(path);
  redirect(data ? path : `${path}?note=already`);
}

export async function setApprovalNotices(form: FormData) {
  const supabase = await supabaseServer();
  const { error } = await supabase.rpc("set_approval_notices", {
    target: field(form, "userId"),
    enabled: field(form, "enabled") === "true",
  });
  if (error) redirect("/accounts?failed=1");
  revalidatePath("/accounts");
  redirect("/accounts");
}
