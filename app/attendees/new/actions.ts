"use server";

import { redirect } from "next/navigation";
import { ATTENDEE_TYPES, SPONSOR_LEVELS } from "@/lib/import";
import { requireViewer } from "@/lib/viewer";

export type AddState = { message?: string; existingId?: string };

const text = (value: unknown) => (typeof value === "string" ? value.slice(0, 300) : "");

// Someone added by hand: an invited speaker, a panelist, or a walk-in at the door. The database
// refuses anyone who is not a lead or on the registration team, and never changes an existing person.
export async function addPerson(_: AddState, form: FormData): Promise<AddState> {
  const { supabase, role } = await requireViewer();
  if (role !== "lead" && role !== "registration") return { message: "Only leads and the registration team can add people." };
  if (!text(form.get("name")).trim()) return { message: "Enter a name." };

  const types = ATTENDEE_TYPES.filter((t) => form.getAll("types").includes(t));
  if (types.length === 0) return { message: "Choose what they are." };
  const level = SPONSOR_LEVELS.find((l) => l === form.get("sponsor_level")) ?? null;

  const { data, error } = await supabase.rpc("add_walk_in", {
    new_name: text(form.get("name")),
    new_email: text(form.get("email")),
    new_organization: text(form.get("organization")),
    new_ticket_type: text(form.get("ticket_type")),
    new_types: types,
    new_level: level,
  });
  if (error) return { message: "That did not save. Check the details and try again." };

  const made = (data as { id: string; existed: boolean }[])[0];
  if (!made.existed) redirect(`/attendees/${made.id}`);
  return {
    message: "Someone with this name is already in the list. If they are a different person, add their email or a middle initial.",
    existingId: made.id,
  };
}
