"use server";

import { redirect } from "next/navigation";
import { ATTENDEE_TYPES, MAX_ROWS, type ImportRow } from "@/lib/import";
import { requireViewer } from "@/lib/viewer";

export type Outcome = {
  row: number;
  id: string | null;
  name: string;
  email: string | null;
  action: "new" | "updated" | "unchanged" | "duplicate" | "skipped";
  changes: string[];
  note: string | null;
};

export type ImportSummary = {
  dry_run: boolean;
  new: number;
  updated: number;
  unchanged: number;
  duplicates: number;
  skipped: number;
  notes: number;
  rows: Outcome[];
};

export type ImportReply = { ok: true; summary: ImportSummary } | { ok: false; message: string };

const text = (value: unknown) => (typeof value === "string" ? value.slice(0, 300) : "");

// Both steps go through the database function, which refuses anyone who is not a lead.
// A preview saves nothing. The real import is all or nothing.
async function run(rows: ImportRow[], types: string[], dryRun: boolean): Promise<ImportReply> {
  const { supabase, role } = await requireViewer();
  if (role !== "lead") return { ok: false, message: "Only leads can import attendees." };

  if (!Array.isArray(rows) || rows.length === 0) return { ok: false, message: "There are no rows to import." };
  if (rows.length > MAX_ROWS) return { ok: false, message: `Import at most ${MAX_ROWS} people at a time.` };
  const chosen = ATTENDEE_TYPES.filter((type) => Array.isArray(types) && types.includes(type));
  if (chosen.length === 0) return { ok: false, message: "Choose at least one kind of person." };

  const allowed = new Set<string>(ATTENDEE_TYPES);
  const people = rows.map((r) => ({
    row: Number.isInteger(r?.row) ? r.row : null,
    name: text(r?.name),
    email: text(r?.email),
    organization: text(r?.organization),
    ticket_type: text(r?.ticket_type),
    sponsor_level: text(r?.sponsor_level),
    types: Array.isArray(r?.types) ? r.types.filter((t) => allowed.has(t)) : [],
  }));

  const { data, error } = await supabase.rpc("import_attendees", {
    people,
    add_types: chosen,
    dry_run: dryRun,
  });
  if (error) return { ok: false, message: "The import did not go through. Nothing was saved." };
  return { ok: true, summary: data as ImportSummary };
}

export async function previewImport(rows: ImportRow[], types: string[]) {
  return run(rows, types, true);
}

export async function runImport(rows: ImportRow[], types: string[]) {
  return run(rows, types, false);
}

export type AddState = { message?: string; existingId?: string };

// Someone added by hand, such as an invited speaker or panelist. It uses the same database function
// as the import, so the same matching applies: adding someone already in the list changes nothing.
export async function addPerson(_: AddState, form: FormData): Promise<AddState> {
  const field = (name: string) => text(form.get(name));
  const types = form.getAll("types").filter((t): t is string => typeof t === "string");
  if (!field("name").trim()) return { message: "Enter a name." };

  const reply = await run(
    [
      {
        row: 1,
        name: field("name"),
        email: field("email"),
        organization: field("organization"),
        ticket_type: field("ticket_type"),
        sponsor_level: field("sponsor_level"),
      },
    ],
    types,
    false,
  );
  if (!reply.ok) return { message: reply.message };

  const outcome = reply.summary.rows[0];
  if (outcome.action === "skipped") return { message: `Not added: ${outcome.note ?? "something is wrong with the details"}.` };
  if (outcome.action === "new" && outcome.id) redirect(`/attendees/${outcome.id}`);
  return {
    message: outcome.action === "updated" ? "This person was already in the list. Their details were updated." : "This person is already in the list.",
    existingId: outcome.id ?? undefined,
  };
}
