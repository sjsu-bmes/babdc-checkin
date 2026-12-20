// Calls the database directly, the way someone bypassing the app would. Made-up people only.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FAKE_ACCOUNTS, FAKE_PASSWORD } from "../scripts/fake-accounts.mjs";
import { localSupabase } from "../scripts/local-supabase.mjs";

const { url, publishableKey, secretKey } = localSupabase();
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(url, secretKey, options);
const clients: Record<string, SupabaseClient> = {};
const mark = "Edittest";
let id: string;

const change = (over: Record<string, unknown> = {}) => ({
  target: id,
  new_name: `${mark} Renamed`,
  new_email: `renamed@edit.example.test`,
  new_organization: "New Co",
  new_ticket_type: "Early",
  new_types: ["attendee"],
  new_level: null,
  ...over,
});

beforeAll(async () => {
  for (const { email } of FAKE_ACCOUNTS) {
    const c = createClient(url, publishableKey, options);
    const { error } = await c.auth.signInWithPassword({ email, password: FAKE_PASSWORD });
    if (error) throw error;
    clients[email.split("@")[0]] = c;
  }
  await admin.from("attendees").delete().like("name", `${mark} %`);
  const { data } = await admin
    .from("attendees")
    .insert({ name: `${mark} Original`, email: "orig@edit.example.test", types: ["attendee"], organization: "Old Co" })
    .select("id")
    .single();
  id = data!.id;
});

afterAll(async () => {
  await admin.from("attendees").delete().like("name", `${mark} %`);
});

describe("editing and removing people", () => {
  it("only leads can", async () => {
    for (const who of ["registration", "advisor", "pending"]) {
      expect((await clients[who].rpc("update_attendee", change())).error).not.toBeNull();
      expect((await clients[who].rpc("delete_attendee", { target: id })).error).not.toBeNull();
    }
    const { data } = await admin.from("attendees").select("name").eq("id", id).single();
    expect(data!.name).toBe(`${mark} Original`);
  });

  it("a lead can change details, and blank boxes clear them", async () => {
    expect((await clients.lead.rpc("update_attendee", change())).error).toBeNull();
    let row = (await admin.from("attendees").select("*").eq("id", id).single()).data!;
    expect(row).toMatchObject({ name: `${mark} Renamed`, email: "renamed@edit.example.test", organization: "New Co", ticket_type: "Early" });

    expect((await clients.lead.rpc("update_attendee", change({ new_email: "  ", new_organization: "" }))).error).toBeNull();
    row = (await admin.from("attendees").select("*").eq("id", id).single()).data!;
    expect(row.email).toBeNull();
    expect(row.organization).toBeNull();
  });

  it("keeps check-in and ID, and only keeps a sponsor level for sponsors", async () => {
    await admin.from("attendees").update({ checked_in_at: new Date().toISOString() }).eq("id", id);
    await clients.lead.rpc("update_attendee", change({ new_types: ["attendee"], new_level: "gold" }));
    let row = (await admin.from("attendees").select("*").eq("id", id).single()).data!;
    expect(row.sponsor_level).toBeNull();
    expect(row.checked_in_at).not.toBeNull();

    await clients.lead.rpc("update_attendee", change({ new_types: ["sponsor", "speaker"], new_level: "gold" }));
    row = (await admin.from("attendees").select("*").eq("id", id).single()).data!;
    expect(row.sponsor_level).toBe("gold");
    expect(row.types).toEqual(["sponsor", "speaker"]);
  });

  it("refuses a blank name, no types, or someone who does not exist", async () => {
    expect((await clients.lead.rpc("update_attendee", change({ new_name: "   " }))).error).not.toBeNull();
    expect((await clients.lead.rpc("update_attendee", change({ new_types: [] }))).error).not.toBeNull();
    expect((await clients.lead.rpc("update_attendee", change({ target: crypto.randomUUID() }))).error).not.toBeNull();
    expect((await clients.lead.rpc("delete_attendee", { target: crypto.randomUUID() })).error).not.toBeNull();
  });

  it("a lead can remove someone", async () => {
    expect((await clients.lead.rpc("delete_attendee", { target: id })).error).toBeNull();
    const { data } = await admin.from("attendees").select("id").eq("id", id);
    expect(data).toEqual([]);
  });
});
