import { writeFileSync } from "node:fs";
import { localSupabase } from "./local-supabase.mjs";

const { url, publishableKey } = localSupabase();
writeFileSync(
  ".env.local",
  `NEXT_PUBLIC_SUPABASE_URL=${url}\nNEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=${publishableKey}\n`,
);
console.log("Wrote .env.local for the local database.");
