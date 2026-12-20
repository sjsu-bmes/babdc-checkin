import Link from "next/link";
import type { Role } from "@/lib/viewer";
import { signOut } from "./actions";
import { Brand } from "./brand";

export function Header({ email, role, current }: { email?: string; role: Role | null; current?: "accounts" | "import" | "qr" | "scan" }) {
  return (
    <header className="site">
      <div className="bar">
      <Brand />
      <div className="row">
        {role && (
          <Link href="/scan" className="nav" aria-current={current === "scan" ? "page" : undefined}>
            Scan
          </Link>
        )}
        {role === "lead" && (
          <Link href="/import" className="nav" aria-current={current === "import" ? "page" : undefined}>
            Import
          </Link>
        )}
        {role === "lead" && (
          <Link href="/qr-emails" className="nav" aria-current={current === "qr" ? "page" : undefined}>
            QR emails
          </Link>
        )}
        {role === "lead" && <Link href="/accounts" className="nav" aria-current={current === "accounts" ? "page" : undefined}>
            Staff accounts
          </Link>}
        <details className="account">
          <summary>Account</summary>
          <div className="menu">
            <span className="muted">Signed in as {email}</span>
            <form action={signOut}>
              <button className="secondary">Sign out</button>
            </form>
          </div>
        </details>
      </div>
      </div>
    </header>
  );
}
