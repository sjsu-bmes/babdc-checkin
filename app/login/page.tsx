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
      {link === "invalid-reset" && (
        <p className="error">That reset link has expired or was already used. Use "Forgot your password?" to get a new one.</p>
      )}
      {link === "invalid" && (
        <p className="error">That confirmation link has expired or was already used. Try signing in.</p>
      )}
      <AuthForm mode="signIn" />
      <p>
        <Link href="/forgot-password">Forgot your password?</Link>
      </p>
      <p>
        New here? <Link href="/signup">Create an account</Link>
      </p>
      </main>
    </>
  );
}
