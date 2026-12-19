import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

// Always acts as the signed-in person, so the database rules apply. The app has no admin key.
export async function supabaseServer() {
  const store = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => store.getAll(),
        setAll: (toSet) => {
          try {
            for (const { name, value, options } of toSet) store.set(name, value, options);
          } catch {
            // Pages cannot set cookies; proxy.ts refreshes the session instead.
          }
        },
      },
    },
  );
}
