// Reads the running local Supabase settings. Refuses anything that is not on this machine.
import { execFileSync } from "node:child_process";

export function localSupabase() {
  const out = execFileSync("npx", ["supabase", "status", "-o", "env"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
  const env = Object.fromEntries(
    [...out.matchAll(/^([A-Z0-9_]+)="(.*)"$/gm)].map((m) => [m[1], m[2]]),
  );
  const url = env.API_URL;
  if (!url || !["127.0.0.1", "localhost"].includes(new URL(url).hostname)) {
    throw new Error("Local Supabase is not running. Run: npm run db:start");
  }
  return { url, publishableKey: env.PUBLISHABLE_KEY, secretKey: env.SECRET_KEY };
}
