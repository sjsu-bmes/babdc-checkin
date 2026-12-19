import Link from "next/link";
import { AuthForm } from "../auth-form";

export default function SignUp() {
  return (
    <main>
      <h1>Create a staff account</h1>
      <p>Only the registration team, advisors and leads are approved.</p>
      <AuthForm mode="signUp" />
      <p>
        Already have one? <Link href="/login">Sign in</Link>
      </p>
    </main>
  );
}
