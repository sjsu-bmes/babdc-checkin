import Link from "next/link";
import { AuthForm } from "../auth-form";

export default async function Login({ searchParams }: { searchParams: Promise<{ link?: string }> }) {
  const { link } = await searchParams;
  return (
    <main>
      <h1>Staff sign in</h1>
      {link === "invalid" && (
        <p className="error">That confirmation link has expired or was already used. Try signing in.</p>
      )}
      <AuthForm mode="signIn" />
      <p>
        New here? <Link href="/signup">Create an account</Link>
      </p>
    </main>
  );
}
