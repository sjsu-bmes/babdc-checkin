import Link from "next/link";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase";
import { Brand } from "../brand";
import { NewPasswordForm } from "../reset-forms";

export default async function ResetPassword() {
  // Only reachable through the emailed link, which signs the person in.
  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login?link=invalid-reset");

  return (
    <>
      <header className="site">
        <div className="bar">
          <Brand />
        </div>
      </header>
      <main className="narrow">
        <p className="eyebrow">Check-in</p>
        <h1>Choose a new password</h1>
        <p>At least 10 characters.</p>
        <NewPasswordForm />
        <p>
          <Link href="/">Cancel</Link>
        </p>
      </main>
    </>
  );
}
