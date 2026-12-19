"use client";

import Link from "next/link";
import { useActionState } from "react";
import { label } from "@/lib/attendee";
import { search, type SearchState } from "./actions";

export function SearchForm() {
  const [state, action, pending] = useActionState(search, { query: "" } as SearchState);
  return (
    <>
      <form action={action} className="row">
        <input
          name="query"
          type="search"
          aria-label="Name or email"
          placeholder="Name or email"
          defaultValue={state.query}
          minLength={2}
          required
        />
        <button disabled={pending}>Search</button>
      </form>
      {state.failed && <p className="error">Search failed. Try again.</p>}
      {state.results && (
        <>
          <p className="muted" role="status">
            {state.results.length === 0
              ? "No one found."
              : state.results.length === 50
                ? "Showing the first 50. Type more to narrow it down."
                : `${state.results.length} found`}
          </p>
          <ul className="cards">
            {state.results.map((a) => (
              <li key={a.id}>
                <Link href={`/attendees/${a.id}`} prefetch={false}>
                  {a.name}
                </Link>
                <div className="muted">
                  {[a.types.map(label).join(", "), a.organization, a.email].filter(Boolean).join(" · ")}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
