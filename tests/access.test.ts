// Calls the database directly, the way someone bypassing the app would.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";
import { FAKE_ACCOUNTS, FAKE_PASSWORD } from "../scripts/fake-accounts.mjs";
import { localSupabase } from "../scripts/local-supabase.mjs";

const { url, publishableKey, secretKey } = localSupabase();
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const client = () => createClient(url, publishableKey, options);
const admin = createClient(url, secretKey, options);

async function signedIn(email: string) {
  const c = client();
  const { error } = await c.auth.signInWithPassword({ email, password: FAKE_PASSWORD });
  if (error) throw error;
  return c;
}

async function userId(c: SupabaseClient) {
  return (await c.auth.getUser()).data.user!.id;
}

const clients: Record<string, SupabaseClient> = {};

beforeAll(async () => {
  for (const { email } of FAKE_ACCOUNTS) clients[email.split("@")[0]] = await signedIn(email);
});

async function readsNothing(c: SupabaseClient) {
  for (const table of ["attendees", "staff"]) {
    const { data } = await c.from(table).select("*");
    expect(data ?? []).toEqual([]);
  }
  const search = await c.rpc("search_attendees", { query: "a" });
  expect(search.data ?? []).toEqual([]);
  expect((await c.rpc("list_accounts")).error).not.toBeNull();
}

describe("no access", () => {
  it("signed out", async () => {
    await readsNothing(client());
  });

  it("signed in but not approved", async () => {
    await readsNothing(clients.pending);
  });

  it("cannot approve themselves", async () => {
    const id = await userId(clients.pending);
    const rpc = await clients.pending.rpc("set_staff_role", { target: id, new_role: "lead" });
    expect(rpc.error).not.toBeNull();
    const insert = await clients.pending.from("staff").insert({ user_id: id, role: "lead" });
    expect(insert.error).not.toBeNull();
  });

  it("a new sign-up cannot sign in before confirming their email", async () => {
    const email = `new-${Date.now()}@example.test`;
    const c = client();
    const signUp = await c.auth.signUp({ email, password: FAKE_PASSWORD });
    expect(signUp.error).toBeNull();
    expect(signUp.data.session).toBeNull();
    expect((await c.auth.signInWithPassword({ email, password: FAKE_PASSWORD })).error).not.toBeNull();
    await admin.auth.admin.deleteUser(signUp.data.user!.id);
  });
});

describe("approved staff", () => {
  it.each(["lead", "registration", "advisor"])("%s can search", async (who) => {
    const { data, error } = await clients[who].rpc("search_attendees", { query: "person12@" });
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
  });

  it("search treats wildcard characters as plain text", async () => {
    const { data } = await clients.registration.rpc("search_attendees", { query: "%" });
    expect(data).toEqual([]);
  });

  it("cannot change attendees directly", async () => {
    const { error } = await clients.lead.from("attendees").update({ name: "x" }).neq("name", "");
    expect(error).not.toBeNull();
  });

  it.each(["registration", "advisor"])("%s cannot manage accounts", async (who) => {
    expect((await clients[who].rpc("list_accounts")).error).not.toBeNull();
    const target = await userId(clients.pending);
    const approve = await clients[who].rpc("set_staff_role", { target, new_role: "advisor" });
    expect(approve.error).not.toBeNull();
    expect((await clients[who].rpc("reject_account", { target })).error).not.toBeNull();
  });
});

describe("leads", () => {
  it("can approve and then remove someone, effective immediately", async () => {
    const target = await userId(clients.pending);
    const approve = await clients.lead.rpc("set_staff_role", { target, new_role: "registration" });
    expect(approve.error).toBeNull();
    expect((await clients.pending.from("attendees").select("id").limit(1)).data).toHaveLength(1);

    const remove = await clients.lead.rpc("set_staff_role", { target, new_role: null });
    expect(remove.error).toBeNull();
    await readsNothing(clients.pending);
  });

  it("cannot change their own access", async () => {
    const target = await userId(clients.lead);
    const { error } = await clients.lead.rpc("set_staff_role", { target, new_role: null });
    expect(error).not.toBeNull();
  });

  it("can reject an unapproved account but not an approved one", async () => {
    const { data } = await admin.auth.admin.createUser({
      email: `reject-${Date.now()}@example.test`,
      password: FAKE_PASSWORD,
      email_confirm: true,
    });
    const approved = await userId(clients.advisor);
    expect((await clients.lead.rpc("reject_account", { target: approved })).error).not.toBeNull();
    expect((await clients.lead.rpc("reject_account", { target: data.user!.id })).error).toBeNull();
    expect((await admin.auth.admin.getUserById(data.user!.id)).data.user).toBeNull();
  });
});

describe("check-in", () => {
  const target = "00000000-0000-4000-8000-000000000002";
  const set = (c: SupabaseClient, done: boolean) =>
    c.rpc("set_attendance", { target, step: "check_in", done });

  it("is refused for signed-out and unapproved people", async () => {
    expect((await set(client(), true)).error).not.toBeNull();
    expect((await set(clients.pending, true)).error).not.toBeNull();
    expect((await clients.pending.rpc("attendance_by", { target })).data).toEqual([]);
  });

  it("records once, shows who, and can be undone", async () => {
    await set(clients.lead, false);
    expect((await set(clients.registration, true)).data).toBe(true);
    expect((await set(clients.advisor, true)).data).toBe(false);
    const by = await clients.lead.rpc("attendance_by", { target });
    expect(by.data?.[0].checked_in_by).toBe("registration@example.test");
    expect((await set(clients.lead, false)).data).toBe(true);
  });
});

describe("approval emails", () => {
  it("only leads can choose who gets them", async () => {
    const target = await userId(clients.lead);
    for (const who of ["pending", "registration", "advisor"]) {
      const { error } = await clients[who].rpc("set_approval_notices", { target, enabled: true });
      expect(error).not.toBeNull();
    }
  });

  it("lead addresses cannot be read through the app's public access", async () => {
    const target = await userId(clients.pending);
    expect((await client().rpc("claim_approval_notice", { target })).error).not.toBeNull();
    expect((await clients.pending.rpc("claim_approval_notice", { target })).error).not.toBeNull();
    expect((await clients.lead.rpc("claim_approval_notice", { target })).error).not.toBeNull();
  });

  it("names the chosen leads once per new account", async () => {
    const target = await userId(clients.lead);
    await clients.lead.rpc("set_approval_notices", { target, enabled: true });
    const { data } = await admin.auth.admin.createUser({
      email: `notice-${Date.now()}@example.test`,
      password: FAKE_PASSWORD,
      email_confirm: true,
    });
    const first = await admin.rpc("claim_approval_notice", { target: data.user!.id });
    expect(first.data?.map((r: { recipient: string }) => r.recipient)).toEqual(["lead@example.test"]);
    expect((await admin.rpc("claim_approval_notice", { target: data.user!.id })).data).toEqual([]);
    await clients.lead.rpc("set_approval_notices", { target, enabled: false });
    await admin.auth.admin.deleteUser(data.user!.id);
  });
});
