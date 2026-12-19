// Fills the LOCAL database with made-up people. Safe to run again.
import { createClient } from "@supabase/supabase-js";
import { FAKE_ACCOUNTS, FAKE_PASSWORD } from "./fake-accounts.mjs";
import { localSupabase } from "./local-supabase.mjs";

const { url, secretKey } = localSupabase();
const admin = createClient(url, secretKey, { auth: { persistSession: false } });

function check({ data, error }) {
  if (error) throw error;
  return data;
}

const existing = check(await admin.auth.admin.listUsers({ perPage: 1000 })).users;
for (const { email, role } of FAKE_ACCOUNTS) {
  const user =
    existing.find((u) => u.email === email) ??
    check(await admin.auth.admin.createUser({ email, password: FAKE_PASSWORD, email_confirm: true }))
      .user;
  if (role) check(await admin.from("staff").upsert({ user_id: user.id, role }));
}

const first = ["Alex", "Sam", "Priya", "Jordan", "Mei", "Diego", "Amara", "Noah", "Lina", "Omar"];
const last = ["Testerson", "Sample", "Example", "Placeholder", "Mockridge", "Demo", "Fakely", "Stub"];
const orgs = ["Example University", "Sample College", "Demo Labs", "Placeholder Biotech"];
const levels = ["platinum", "gold", "silver"];

const attendees = Array.from({ length: 200 }, (_, i) => {
  const name = `${first[i % first.length]} ${last[i % last.length]} ${i + 1}`;
  const types = i % 10 === 0 ? ["sponsor"] : i % 7 === 0 ? ["attendee", "poster_presenter"] : ["attendee"];
  return {
    // Fixed fake IDs, so running again updates the same rows.
    id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`,
    name,
    email: i % 13 === 0 ? null : `person${i + 1}@example.com`,
    types,
    sponsor_level: types.includes("sponsor") ? levels[i % 3] : null,
    ticket_type: types.includes("attendee") ? (i % 3 === 0 ? "Standard" : "Early") : null,
    organization: orgs[i % orgs.length],
  };
});
check(await admin.from("attendees").upsert(attendees));

console.log(`Seeded ${attendees.length} fake attendees and ${FAKE_ACCOUNTS.length} test accounts.`);
