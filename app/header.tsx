import Link from "next/link";
import type { Role } from "@/lib/viewer";
import { signOut } from "./actions";

export function Header({ email, role }: { email?: string; role: Role | null }) {
  return (
    <header>
      <Link href="/">BABDC Check-in</Link>
      <div className="row">
        {role === "lead" && <Link href="/accounts">Staff accounts</Link>}
        <span className="muted">{email}</span>
        <form action={signOut}>
          <button>Sign out</button>
        </form>
      </div>
    </header>
  );
}
