// Calls the database directly, the way someone bypassing the app would. Made-up people only.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FAKE_ACCOUNTS, FAKE_PASSWORD } from "../scripts/fake-accounts.mjs";
import { localSupabase } from "../scripts/local-supabase.mjs";

const { url, publishableKey, secretKey } = localSupabase();
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const client = () => createClient(url, publishableKey, options);
const admin = createClient(url, secretKey, options);
const clients: Record<string, SupabaseClient> = {};

const domain = "qr.example.test";
const mark = "Qrtest";

async function signedIn(email: string) {
  const c = client();
  const { error } = await c.auth.signInWithPassword({ email, password: FAKE_PASSWORD });
  if (error) throw error;
  return c;
}

async function clean() {
  await admin.from("attendees").delete().like("name", `${mark} %`);
}

// Existing people (the 200 seeded ones) are already in the way, so each test marks them as sent first.
async function onlyMine() {
  await admin.from("attendees").update({ qr_emailed_at: new Date().toISOString() }).not("name", "like", `${mark} %`);
}

beforeAll(async () => {
  for (const { email } of FAKE_ACCOUNTS) clients[email.split("@")[0]] = await signedIn(email);
  await clean();
  await admin.from("attendees").insert([
    { name: `${mark} One`, email: `one@${domain}`, types: ["attendee"] },
    { name: `${mark} Two`, email: `two@${domain}`, types: ["poster_presenter"] },
    { name: `${mark} NoMail`, types: ["attendee"] },
    { name: `${mark} Sponsor`, email: `sponsor@${domain}`, types: ["sponsor"] },
    { name: `${mark} Speaker`, email: `speaker@${domain}`, types: ["speaker"] },
  ]);
});

afterAll(async () => {
  await clean();
  // Put the seeded people back as "not sent".
  await admin.from("attendees").update({ qr_emailed_at: null, qr_emailed_by: null }).not("id", "is", null);
});

describe("who can email QR codes", () => {
  it("only leads", async () => {
    for (const who of ["registration", "advisor", "pending"]) {
      expect((await clients[who].rpc("qr_email_counts")).error).not.toBeNull();
      expect((await clients[who].rpc("claim_qr_emails", { send_types: ["attendee"], batch: 5 })).error).not.toBeNull();
      expect((await clients[who].rpc("release_qr_email", { target: crypto.randomUUID() })).error).not.toBeNull();
      expect((await clients[who].rpc("mark_qr_emailed", { target: crypto.randomUUID() })).error).not.toBeNull();
    }
    expect((await client().rpc("claim_qr_emails", { send_types: ["attendee"], batch: 5 })).error).not.toBeNull();
  });

  it("rejects an empty choice and an oversized batch", async () => {
    expect((await clients.lead.rpc("claim_qr_emails", { send_types: [], batch: 5 })).error).not.toBeNull();
    expect((await clients.lead.rpc("claim_qr_emails", { send_types: ["attendee"], batch: 1000 })).error).not.toBeNull();
  });
});

describe("claiming people to email", () => {
  it("picks only the chosen groups, only people with an email, and each person once", async () => {
    await onlyMine();
    const first = await clients.lead.rpc("claim_qr_emails", { send_types: ["attendee", "poster_presenter"], batch: 50 });
    expect(first.error).toBeNull();
    expect(first.data.map((p: { name: string }) => p.name).sort()).toEqual([`${mark} One`, `${mark} Two`]);

    const again = await clients.lead.rpc("claim_qr_emails", { send_types: ["attendee", "poster_presenter"], batch: 50 });
    expect(again.data).toEqual([]);
  });

  it("stamps who sent it, and releasing puts a person back", async () => {
    const { data } = await admin.from("attendees").select("id, qr_emailed_at, qr_emailed_by").eq("email", `one@${domain}`);
    expect(data![0].qr_emailed_at).not.toBeNull();
    expect(data![0].qr_emailed_by).not.toBeNull();

    expect((await clients.lead.rpc("release_qr_email", { target: data![0].id })).error).toBeNull();
    const retry = await clients.lead.rpc("claim_qr_emails", { send_types: ["attendee"], batch: 50 });
    expect(retry.data.map((p: { name: string }) => p.name)).toEqual([`${mark} One`]);
  });

  it("respects the batch size", async () => {
    await admin.from("attendees").update({ qr_emailed_at: null }).like("name", `${mark} %`);
    await onlyMine();
    const batch = await clients.lead.rpc("claim_qr_emails", { send_types: ["attendee", "poster_presenter", "speaker"], batch: 2 });
    expect(batch.data).toHaveLength(2);
    const rest = await clients.lead.rpc("claim_qr_emails", { send_types: ["attendee", "poster_presenter", "speaker"], batch: 5 });
    expect(rest.data).toHaveLength(1);
  });

  it("says how many people are waiting, counting a person once", async () => {
    await admin.from("attendees").update({ qr_emailed_at: null }).like("name", `${mark} %`);
    const both = await clients.lead.rpc("qr_email_waiting", { send_types: ["attendee", "poster_presenter", "speaker"] });
    expect(Number(both.data)).toBe(3);
    expect((await clients.registration.rpc("qr_email_waiting", { send_types: ["attendee"] })).error).not.toBeNull();
    await onlyMine();
  });

  it("counts each group", async () => {
    const { data } = await clients.lead.rpc("qr_email_counts");
    const sponsors = data.find((r: { kind: string }) => r.kind === "sponsor");
    expect(Number(sponsors.total)).toBeGreaterThanOrEqual(1);
    expect(Number(sponsors.with_email)).toBeGreaterThanOrEqual(1);
  });

  it("marks one person by hand", async () => {
    await clients.lead.rpc("release_qr_email", { target: (await admin.from("attendees").select("id").eq("email", `sponsor@${domain}`)).data![0].id });
    const id = (await admin.from("attendees").select("id").eq("email", `sponsor@${domain}`)).data![0].id;
    expect((await clients.lead.rpc("mark_qr_emailed", { target: id })).error).toBeNull();
    const { data } = await admin.from("attendees").select("qr_emailed_at").eq("id", id);
    expect(data![0].qr_emailed_at).not.toBeNull();
  });
});
