"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ATTENDEE_TYPES, SPONSOR_LEVELS } from "@/lib/import";
import { requireViewer } from "@/lib/viewer";

export type EditState = { message?: string };

const text = (value: unknown) => (typeof value === "string" ? value.slice(0, 300) : "");

async function lead() {
  const viewer = await requireViewer();
  return viewer.role === "lead" ? viewer : null;
}

export async function saveAttendee(_: EditState, form: FormData): Promise<EditState> {
  const viewer = await lead();
  const id = text(form.get("id"));
  if (!viewer) return { message: "Only leads can edit people." };
  if (!text(form.get("name")).trim()) return { message: "Enter a name." };

  const types = ATTENDEE_TYPES.filter((t) => form.getAll("types").includes(t));
  if (types.length === 0) return { message: "Choose at least one type." };
  const level = SPONSOR_LEVELS.find((l) => l === form.get("sponsor_level")) ?? null;

  const { error } = await viewer.supabase.rpc("update_attendee", {
    target: id,
    new_name: text(form.get("name")),
    new_email: text(form.get("email")),
    new_organization: text(form.get("organization")),
    new_ticket_type: text(form.get("ticket_type")),
    new_types: types,
    new_level: level,
  });
  if (error) return { message: "That did not save. Check the details and try again." };

  revalidatePath(`/attendees/${id}`);
  redirect(`/attendees/${id}?note=saved`);
}

export async function removeAttendee(_: EditState, form: FormData): Promise<EditState> {
  const viewer = await lead();
  const id = text(form.get("id"));
  if (!viewer) return { message: "Only leads can remove people." };
  if (form.get("confirmed") !== "on") return { message: "Tick the box to confirm." };

  const { error } = await viewer.supabase.rpc("delete_attendee", { target: id });
  if (error) return { message: "That did not work. Try again." };
  redirect("/?note=removed");
}
