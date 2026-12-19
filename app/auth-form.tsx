"use client";

import { useActionState } from "react";
import { signIn, signUp } from "./actions";

export function AuthForm({ mode }: { mode: "signIn" | "signUp" }) {
  const isSignUp = mode === "signUp";
  const [state, action, pending] = useActionState(isSignUp ? signUp : signIn, {});
  return (
    <form action={action} className="stack">
      <label>
        Email
        <input name="email" type="email" autoComplete="email" required />
      </label>
      <label>
        Password
        <input
          name="password"
          type="password"
          autoComplete={isSignUp ? "new-password" : "current-password"}
          minLength={isSignUp ? 10 : undefined}
          required
        />
      </label>
      <button disabled={pending}>{isSignUp ? "Create account" : "Sign in"}</button>
      {state.message && <p role="status">{state.message}</p>}
    </form>
  );
}
