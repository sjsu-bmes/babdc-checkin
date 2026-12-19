import Link from "next/link";
import { AuthForm } from "../auth-form";
import { Brand } from "../brand";

export default async function Login({ searchParams }: { searchParams: Promise<{ link?: string }> }) {
  const { link } = await searchParams;
  return (
    <>
      <header className="site">
        <div className="bar">
          <Brand />
        </div>
      </header>
      <main className="narrow">
      <p className="eyebrow">Check-in</p>
      <h1>Staff sign in</h1>
      {link === "invalid" && (
        <p className="error">That confirmation link has expired or was already used. Try signing in.</p>
      )}
      <AuthForm mode="signIn" />
      <p>
        New here? <Link href="/signup">Create an account</Link>
      </p>
      </main>
    </>
  );
}
