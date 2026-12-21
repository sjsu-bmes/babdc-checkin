import Link from "next/link";
import type { Role } from "@/lib/viewer";
import { signOut } from "./actions";
import { Brand } from "./brand";

type Page = "accounts" | "add" | "import" | "qr" | "scan" | "sponsors";

const manage: { page: Page; href: string; text: string }[] = [
  { page: "import", href: "/import", text: "Import" },
  { page: "qr", href: "/qr-emails", text: "QR emails" },
  { page: "sponsors", href: "/sponsors", text: "Sponsors" },
  { page: "accounts", href: "/accounts", text: "Staff accounts" },
];

export function Header({ email, role, current }: { email?: string; role: Role | null; current?: Page }) {
  const canAdd = role === "lead" || role === "registration";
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
          {canAdd && (
            <Link href="/attendees/new" className="nav" aria-current={current === "add" ? "page" : undefined}>
              Add person
            </Link>
          )}
          {role === "lead" && (
            <details className="account">
              <summary aria-current={manage.some((m) => m.page === current) ? "page" : undefined}>Manage</summary>
              <div className="menu">
                {manage.map((m) => (
                  <Link key={m.page} href={m.href} className="nav" aria-current={current === m.page ? "page" : undefined}>
                    {m.text}
                  </Link>
                ))}
              </div>
            </details>
          )}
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
