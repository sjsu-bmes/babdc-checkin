// Calls the database directly, the way someone bypassing the app would. Made-up people only.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FAKE_ACCOUNTS, FAKE_PASSWORD } from "../scripts/fake-accounts.mjs";
import { localSupabase } from "../scripts/local-supabase.mjs";

const { url, publishableKey, secretKey } = localSupabase();
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const client = () => createClient(url, publishableKey, options);
const admin = createClient(url, secretKey, options);

// Everything this file creates uses this address and name, so it can be found and removed.
const domain = "import.example.test";
const mark = "Importtest";

async function signedIn(email: string) {
  const c = client();
  const { error } = await c.auth.signInWithPassword({ email, password: FAKE_PASSWORD });
  if (error) throw error;
  return c;
}

const clients: Record<string, SupabaseClient> = {};

type Row = {
  row?: number;
  name: string;
  email?: string;
  organization?: string;
  ticket_type?: string;
  sponsor_level?: string;
  types?: string[];
};
type Outcome = { row: number; id: string | null; name: string; action: string; changes: string[]; note: string | null };
type Result = {
  dry_run: boolean;
  new: number;
  updated: number;
  unchanged: number;
  duplicates: number;
  skipped: number;
  rows: Outcome[];
};

async function run(who: string, people: Row[], types: string[], dryRun: boolean) {
  const { data, error } = await clients[who].rpc("import_attendees", {
    people,
    add_types: types,
    dry_run: dryRun,
  });
  if (error) throw error;
  return data as Result;
}

async function saved(email: string) {
  const { data } = await admin.from("attendees").select("*").eq("email", email);
  return data ?? [];
}

async function clean() {
  await admin.from("attendees").delete().like("name", `${mark} %`);
}

beforeAll(async () => {
  for (const { email } of FAKE_ACCOUNTS) clients[email.split("@")[0]] = await signedIn(email);
  await clean();
});
afterAll(clean);

describe("who can import", () => {
  const people = [{ name: `${mark} Nope`, email: `nope@${domain}` }];

  it("nobody but a lead", async () => {
    for (const who of ["registration", "advisor", "pending"]) {
      const { error } = await clients[who].rpc("import_attendees", { people, add_types: ["attendee"], dry_run: false });
      expect(error).not.toBeNull();
    }
    const signedOut = await client().rpc("import_attendees", { people, add_types: ["attendee"], dry_run: false });
    expect(signedOut.error).not.toBeNull();
    expect(await saved(`nope@${domain}`)).toEqual([]);
  });

  it("a lead needs to choose at least one type", async () => {
    const { error } = await clients.lead.rpc("import_attendees", { people, add_types: [], dry_run: true });
    expect(error).not.toBeNull();
  });
});

describe("dry run", () => {
  it("reports what would happen and saves nothing", async () => {
    const result = await run("lead", [{ name: `${mark} Dry`, email: `dry@${domain}` }], ["attendee"], true);
    expect(result.dry_run).toBe(true);
    expect(result.new).toBe(1);
    expect(await saved(`dry@${domain}`)).toEqual([]);
  });
});

describe("import", () => {
  it("adds people with random IDs, then leaves them alone when the same file is imported again", async () => {
    const file: Row[] = [
      { row: 2, name: `${mark} Ada`, email: `Ada@${domain}`, organization: "Made Up Labs", ticket_type: "Early" },
      { row: 3, name: `  ${mark}   Grace `, email: `grace@${domain}`, sponsor_level: "Gold" },
    ];
    const first = await run("lead", file, ["attendee"], false);
    expect([first.new, first.updated, first.unchanged, first.skipped]).toEqual([2, 0, 0, 0]);
    const [ada] = await saved(`ada@${domain}`);
    expect(ada.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(ada).toMatchObject({ name: `${mark} Ada`, organization: "Made Up Labs", ticket_type: "Early", types: ["attendee"] });
    const [grace] = await saved(`grace@${domain}`);
    expect(grace).toMatchObject({ name: `${mark} Grace`, sponsor_level: "gold" });

    const again = await run("lead", file, ["attendee"], false);
    expect([again.new, again.updated, again.unchanged]).toEqual([0, 0, 2]);
    expect((await saved(`ada@${domain}`))[0].id).toBe(ada.id);
  });

  it("keeps the ID and the check-in record when a person's details change", async () => {
    const [before] = await saved(`ada@${domain}`);
    await clients.lead.rpc("set_attendance", { target: before.id, step: "check_in", done: true });

    const result = await run("lead", [{ name: `${mark} ADA`, email: `ada@${domain}`, organization: "New Company" }], ["attendee"], false);
    expect(result.updated).toBe(1);
    expect(result.rows[0].changes).toEqual(["company"]);

    const [after] = await saved(`ada@${domain}`);
    expect(after.id).toBe(before.id);
    expect(after.organization).toBe("New Company");
    expect(after.checked_in_at).not.toBeNull();
    expect(after.checked_in_by).toBe(before.checked_in_by ?? after.checked_in_by);
  });

  it("never erases saved details with blank cells, and only adds types", async () => {
    const result = await run("lead", [{ name: `${mark} Ada`, email: "", organization: "", ticket_type: "" }], ["poster_presenter"], false);
    expect(result.updated).toBe(1);
    expect(result.rows[0].changes).toEqual(["type"]);
    const [ada] = await saved(`ada@${domain}`);
    expect(ada).toMatchObject({ organization: "New Company", ticket_type: "Early" });
    expect([...ada.types].sort()).toEqual(["attendee", "poster_presenter"]);
  });

  it("fills in an email for someone first imported without one", async () => {
    await run("lead", [{ name: `${mark} Linus` }], ["volunteer"], false);
    const result = await run("lead", [{ name: `${mark} Linus`, email: `linus@${domain}` }], ["volunteer"], false);
    expect(result.updated).toBe(1);
    expect(result.rows[0].changes).toEqual(["email"]);
    expect(await saved(`linus@${domain}`)).toHaveLength(1);
  });

  it("treats the same person twice in one file as one", async () => {
    const result = await run(
      "lead",
      [{ name: `${mark} Twice`, email: `twice@${domain}` }, { name: `${mark} Twice`, email: `twice@${domain}` }],
      ["attendee"],
      false,
    );
    expect([result.new, result.duplicates]).toEqual([1, 1]);
    expect(await saved(`twice@${domain}`)).toHaveLength(1);
  });

  it("keeps two people who share an email apart, and says so", async () => {
    const shared = `shared@${domain}`;
    await run("lead", [{ name: `${mark} Sam`, email: shared }], ["attendee"], false);
    const result = await run("lead", [{ name: `${mark} Pat`, email: shared }], ["attendee"], false);
    expect(result.new).toBe(1);
    expect(result.rows[0].note).toContain(`${mark} Sam`);
    expect(await saved(shared)).toHaveLength(2);
  });

  it("skips rows with problems and imports the rest", async () => {
    const result = await run(
      "lead",
      [
        { row: 2, name: "", email: `blank@${domain}` },
        { row: 3, name: `${mark} Bad`, email: "not-an-email" },
        { row: 4, name: `${mark} Fine`, email: `fine@${domain}`, sponsor_level: "Bronze" },
      ],
      ["attendee"],
      false,
    );
    expect([result.new, result.skipped]).toEqual([1, 2]);
    expect(result.rows.map((r) => r.action)).toEqual(["skipped", "skipped", "new"]);
    expect(result.rows[2].note).toContain("Bronze");
    expect((await saved(`fine@${domain}`))[0].sponsor_level).toBeNull();
    expect(await saved("not-an-email")).toEqual([]);
  });

  it("accepts a person with no email", async () => {
    const result = await run("lead", [{ name: `${mark} Nomail` }], ["attendee"], false);
    expect(result.new).toBe(1);
    const { data } = await admin.from("attendees").select("email").eq("name", `${mark} Nomail`);
    expect(data).toEqual([{ email: null }]);
  });

  it("matches what the dry run said", async () => {
    const file: Row[] = [
      { name: `${mark} Ada`, email: `ada@${domain}`, sponsor_level: "silver" },
      { name: `${mark} Brand New`, email: `brandnew@${domain}` },
    ];
    const preview = await run("lead", file, ["sponsor"], true);
    const real = await run("lead", file, ["sponsor"], false);
    expect(real.rows.map((r) => r.action)).toEqual(preview.rows.map((r) => r.action));
    expect([real.new, real.updated]).toEqual([preview.new, preview.updated]);
  });

  it("gives a row its own types when it has them, and reports each person's ID", async () => {
    const result = await run(
      "lead",
      [
        { name: `${mark} Poster`, email: `poster@${domain}`, types: ["poster_presenter"] },
        { name: `${mark} Regular`, email: `regular@${domain}` },
      ],
      ["attendee"],
      false,
    );
    expect((await saved(`poster@${domain}`))[0].types).toEqual(["poster_presenter"]);
    expect((await saved(`regular@${domain}`))[0].types).toEqual(["attendee"]);
    expect(result.rows[0].id).toBe((await saved(`poster@${domain}`))[0].id);
  });

  it("accepts the diamond sponsor level", async () => {
    await run("lead", [{ name: `${mark} Diamond`, email: `diamond@${domain}`, sponsor_level: "Diamond" }], ["sponsor"], false);
    expect((await saved(`diamond@${domain}`))[0].sponsor_level).toBe("diamond");
  });

  it("accepts invited guests and advisors", async () => {
    await run("lead", [{ name: `${mark} Speaker`, email: `speaker@${domain}` }], ["guest"], false);
    await run("lead", [{ name: `${mark} Advisor`, email: `advisor@${domain}` }], ["advisor", "volunteer"], false);
    expect((await saved(`speaker@${domain}`))[0].types).toEqual(["guest"]);
    expect([...(await saved(`advisor@${domain}`))[0].types].sort()).toEqual(["advisor", "volunteer"]);
  });
});
