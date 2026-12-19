import { writeFileSync } from "node:fs";
import { localSupabase } from "./local-supabase.mjs";

const { url, publishableKey, secretKey } = localSupabase();
writeFileSync(
  ".env.local",
  `NEXT_PUBLIC_SUPABASE_URL=${url}\nNEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=${publishableKey}\n` +
    `SUPABASE_SECRET_KEY=${secretKey}\nSMTP_HOST=127.0.0.1\nSMTP_PORT=54325\nAPP_URL=http://localhost:3000\n`,
);
console.log("Wrote .env.local for the local database.");
