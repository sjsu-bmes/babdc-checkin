"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ATTENDEE_TYPES } from "@/lib/import";
import { emailIsSetUp, sendQrEmails } from "@/lib/qr-email";
import { requireViewer } from "@/lib/viewer";

export type SendState = { message?: string; problem?: boolean };

const MAX_BATCH = 100;

async function lead() {
  const viewer = await requireViewer();
  return viewer.role === "lead" ? viewer : null;
}

function chosenTypes(values: unknown[]) {
  return ATTENDEE_TYPES.filter((t) => values.includes(t));
}

export async function countWaiting(types: string[]): Promise<number> {
  const viewer = await lead();
  const chosen = chosenTypes(types);
  if (!viewer || chosen.length === 0) return 0;
  const { data, error } = await viewer.supabase.rpc("qr_email_waiting", { send_types: chosen });
  return error ? 0 : Number(data);
}

// A sample to the lead's own address, with a code that belongs to nobody.
export async function sendTest(): Promise<SendState> {
  const viewer = await lead();
  if (!viewer?.email) return { message: "Only leads can send emails.", problem: true };
  if (!emailIsSetUp()) return { message: "Email is not set up on this site.", problem: true };
  const { sent } = await sendQrEmails([{ id: crypto.randomUUID(), name: "Test Person", email: viewer.email }], true);
  return sent === 1
    ? { message: `Test sent to ${viewer.email}. Check your inbox and spam folder.` }
    : { message: "The test email did not send. Check the email settings.", problem: true };
}

export async function sendBatch(_: SendState, form: FormData): Promise<SendState> {
  const viewer = await lead();
  if (!viewer) return { message: "Only leads can send emails.", problem: true };
  if (!emailIsSetUp()) return { message: "Email is not set up on this site.", problem: true };
  if (form.get("confirmed") !== "on") return { message: "Tick the box to confirm.", problem: true };

  const types = chosenTypes(form.getAll("types"));
  if (types.length === 0) return { message: "Choose at least one group.", problem: true };
  const batch = Math.min(Math.max(Math.floor(Number(form.get("batch"))) || 0, 1), MAX_BATCH);

  // People are marked as sent as they are picked, so a second press or a second lead never repeats them.
  const { data, error } = await viewer.supabase.rpc("claim_qr_emails", { send_types: types, batch });
  if (error) return { message: "Could not start the send. Nothing was emailed.", problem: true };
  const people = data as { id: string; name: string; email: string }[];
  if (people.length === 0) return { message: "Nobody is waiting in those groups." };

  const { sent, failed } = await sendQrEmails(people);
  for (const id of failed) await viewer.supabase.rpc("release_qr_email", { target: id });
  revalidatePath("/qr-emails");

  const more = await countWaiting(types);
  const failedText = failed.length > 0 ? ` ${failed.length} did not send and are still waiting, so pressing again retries them.` : "";
  const moreText = more > 0 ? ` ${more} still waiting.` : " Nobody else is waiting.";
  return { message: `Sent ${sent} ${sent === 1 ? "email" : "emails"}.${failedText}${moreText}`, problem: failed.length > 0 };
}

// One person, by hand: a first send or a resend.
export async function emailQr(form: FormData) {
  const viewer = await lead();
  const id = form.get("id");
  if (!viewer || typeof id !== "string") redirect("/");
  const path = `/attendees/${encodeURIComponent(id)}`;

  const { data } = await viewer.supabase.from("attendees").select("id, name, email").eq("id", id).maybeSingle();
  if (!data?.email) redirect(`${path}?note=noemail`);
  if (!emailIsSetUp()) redirect(`${path}?note=emailfailed`);

  const { sent } = await sendQrEmails([{ id: data.id, name: data.name, email: data.email }]);
  if (sent === 1) await viewer.supabase.rpc("mark_qr_emailed", { target: id });
  revalidatePath(path);
  redirect(`${path}?note=${sent === 1 ? "emailed" : "emailfailed"}`);
}
