import Link from "next/link";
import { Brand } from "../brand";
import { ForgotForm } from "../reset-forms";

export default function ForgotPassword() {
  return (
    <>
      <header className="site">
        <div className="bar">
          <Brand />
        </div>
      </header>
      <main className="narrow">
        <p className="eyebrow">Check-in</p>
        <h1>Reset your password</h1>
        <p>Enter the email you signed up with and we will send you a link.</p>
        <ForgotForm />
        <p>
          <Link href="/login">Back to sign in</Link>
        </p>
      </main>
    </>
  );
}
