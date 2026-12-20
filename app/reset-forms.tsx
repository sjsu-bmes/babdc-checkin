"use client";

import { useActionState } from "react";
import { requestReset, setNewPassword } from "./actions";

export function ForgotForm() {
  const [state, action, pending] = useActionState(requestReset, {});
  return (
    <form action={action} className="stack">
      <label>
        Email
        <input name="email" type="email" autoComplete="email" required />
      </label>
      <button disabled={pending}>{pending ? "Sending…" : "Send reset link"}</button>
      {state.message && <p role="status">{state.message}</p>}
    </form>
  );
}

export function NewPasswordForm() {
  const [state, action, pending] = useActionState(setNewPassword, {});
  return (
    <form action={action} className="stack">
      <label>
        New password
        <input name="password" type="password" autoComplete="new-password" minLength={10} required />
      </label>
      <label>
        Type it again
        <input name="confirm" type="password" autoComplete="new-password" minLength={10} required />
      </label>
      <button disabled={pending}>{pending ? "Saving…" : "Change password"}</button>
      {state.message && <p role="alert" className="error">{state.message}</p>}
    </form>
  );
}
