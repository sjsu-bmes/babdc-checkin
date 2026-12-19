import Link from "next/link";
import { AuthForm } from "../auth-form";
import { Brand } from "../brand";

export default function SignUp() {
  return (
    <>
      <header className="site">
        <div className="bar">
          <Brand />
        </div>
      </header>
      <main className="narrow">
      <p className="eyebrow">Check-in</p>
      <h1>Create a staff account</h1>
      <p>Only the registration team, advisors and leads are approved.</p>
      <AuthForm mode="signUp" />
      <p>
        Already have one? <Link href="/login">Sign in</Link>
      </p>
      </main>
    </>
  );
}
