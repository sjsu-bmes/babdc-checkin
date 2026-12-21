// Calls the database directly, the way someone bypassing the app would. Made-up people only.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FAKE_ACCOUNTS, FAKE_PASSWORD } from "../scripts/fake-accounts.mjs";
import { localSupabase } from "../scripts/local-supabase.mjs";

const { url, publishableKey, secretKey } = localSupabase();
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(url, secretKey, options);
const clients: Record<string, SupabaseClient> = {};
const mark = "Walktest";
const domain = "walk.example.test";

const walkIn = (over: Record<string, unknown> = {}) => ({
  new_name: `${mark} Person`,
  new_email: `person@${domain}`,
  new_organization: "Walk Co",
  new_ticket_type: "Door",
  new_types: ["attendee"],
  new_level: null,
  ...over,
});

async function clean() {
  await admin.from("attendees").delete().like("name", `${mark} %`);
}

beforeAll(async () => {
  for (const { email } of FAKE_ACCOUNTS) {
    const c = createClient(url, publishableKey, options);
    const { error } = await c.auth.signInWithPassword({ email, password: FAKE_PASSWORD });
    if (error) throw error;
    clients[email.split("@")[0]] = c;
  }
  await clean();
});

afterAll(clean);

describe("check-in counts", () => {
  it("any approved staff can read them, a pending account cannot", async () => {
    for (const who of ["lead", "registration", "advisor"]) {
      const { data, error } = await clients[who].rpc("attendance_counts");
      expect(error).toBeNull();
      expect(data[0].kind).toBe("all");
    }
    expect((await clients.pending.rpc("attendance_counts")).error).not.toBeNull();
  });

  it("counts check-ins and badges", async () => {
    const before = Number((await clients.lead.rpc("attendance_counts")).data.find((r: { kind: string }) => r.kind === "all").checked_in);
    await admin.from("attendees").insert({ name: `${mark} Counted`, types: ["attendee"], checked_in_at: new Date().toISOString() });
    const all = (await clients.lead.rpc("attendance_counts")).data.find((r: { kind: string }) => r.kind === "all");
    expect(Number(all.checked_in)).toBe(before + 1);
    expect(Number(all.total)).toBeGreaterThanOrEqual(1);
  });
});

describe("adding a walk-in", () => {
  it("leads and registration can, advisors and pending accounts cannot", async () => {
    expect((await clients.advisor.rpc("add_walk_in", walkIn())).error).not.toBeNull();
    expect((await clients.pending.rpc("add_walk_in", walkIn())).error).not.toBeNull();
    const made = await clients.registration.rpc("add_walk_in", walkIn());
    expect(made.error).toBeNull();
    expect(made.data[0].existed).toBe(false);
    const row = (await admin.from("attendees").select("*").eq("id", made.data[0].id).single()).data!;
    expect(row).toMatchObject({ name: `${mark} Person`, email: `person@${domain}`, organization: "Walk Co", types: ["attendee"] });
  });

  it("does not change or duplicate someone already there", async () => {
    const again = await clients.lead.rpc("add_walk_in", walkIn({ new_organization: "Other Co", new_email: "" }));
    expect(again.data[0].existed).toBe(true);
    const spaced = await clients.lead.rpc("add_walk_in", walkIn({ new_name: `  ${mark.toLowerCase()}   PERSON ` }));
    expect(spaced.data[0].existed).toBe(true);
    const rows = (await admin.from("attendees").select("organization").like("name", `${mark} Person`)).data!;
    expect(rows).toEqual([{ organization: "Walk Co" }]);
  });

  it("treats a different email as a different person", async () => {
    const other = await clients.lead.rpc("add_walk_in", walkIn({ new_email: `second@${domain}` }));
    expect(other.data[0].existed).toBe(false);
  });

  it("needs a name and a type, and only keeps a level for sponsors", async () => {
    expect((await clients.lead.rpc("add_walk_in", walkIn({ new_name: "  " }))).error).not.toBeNull();
    expect((await clients.lead.rpc("add_walk_in", walkIn({ new_name: `${mark} NoType`, new_types: [] }))).error).not.toBeNull();
    const plain = await clients.lead.rpc("add_walk_in", walkIn({ new_name: `${mark} Plain`, new_email: "", new_level: "gold" }));
    const sponsor = await clients.lead.rpc("add_walk_in", walkIn({ new_name: `${mark} Sponsor`, new_email: "", new_types: ["sponsor"], new_level: "gold" }));
    const levels = (await admin.from("attendees").select("name, sponsor_level").in("id", [plain.data[0].id, sponsor.data[0].id])).data!;
    expect(levels.find((r) => r.name.endsWith("Plain"))!.sponsor_level).toBeNull();
    expect(levels.find((r) => r.name.endsWith("Sponsor"))!.sponsor_level).toBe("gold");
  });
});

describe("sponsor allowances", () => {
  it("only leads", async () => {
    for (const who of ["registration", "advisor", "pending"]) {
      expect((await clients[who].rpc("sponsor_allowances")).error).not.toBeNull();
    }
  });

  it("compares each sponsor's allowance with the people listed under the same company", async () => {
    await clean();
    await admin.from("attendees").insert([
      { name: `${mark} Rep`, types: ["sponsor"], sponsor_level: "silver", organization: "Acme  Medical" },
      { name: `${mark} A`, types: ["attendee"], organization: "acme medical" },
      { name: `${mark} B`, types: ["attendee"], organization: "ACME MEDICAL " },
      { name: `${mark} C`, types: ["attendee"], organization: "Acme Medical" },
      { name: `${mark} D`, types: ["attendee"], organization: "Someone Else" },
    ]);
    const { data, error } = await clients.lead.rpc("sponsor_allowances");
    expect(error).toBeNull();
    const acme = data.find((r: { company: string }) => r.company.toLowerCase().replace(/\s+/g, " ") === "acme medical");
    expect(acme).toMatchObject({ level: "silver", allowance: 2 });
    expect(Number(acme.contacts)).toBe(1);
    expect(Number(acme.registered)).toBe(3);
  });
});
