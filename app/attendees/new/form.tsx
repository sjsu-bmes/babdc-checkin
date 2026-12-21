"use client";

import Link from "next/link";
import { useActionState } from "react";
import { label } from "@/lib/attendee";
import { ATTENDEE_TYPES, SPONSOR_LEVELS } from "@/lib/import";
import { addPerson, type AddState } from "./actions";

export function AddPersonForm({ defaultType }: { defaultType: string }) {
  const [state, action, pending] = useActionState(addPerson, {} as AddState);
  return (
    <form action={action} className="stack">
      <label>
        Name
        <input name="name" required maxLength={200} autoComplete="off" />
      </label>
      <label>
        Email (optional)
        <input name="email" type="email" maxLength={200} autoComplete="off" />
      </label>
      <label>
        Company or school (optional)
        <input name="organization" maxLength={200} autoComplete="off" />
      </label>
      <label>
        Role or ticket type (optional)
        <input name="ticket_type" maxLength={200} placeholder="Alumni panel, Keynote speaker…" autoComplete="off" />
      </label>
      <fieldset>
        <legend className="muted">What are they?</legend>
        <div className="row checks">
          {ATTENDEE_TYPES.map((t) => (
            <label key={t} className="check">
              <input type="checkbox" name="types" value={t} defaultChecked={t === defaultType} />
              {label(t)}
            </label>
          ))}
        </div>
      </fieldset>
      <label>
        Sponsor level (only for sponsors)
        <select name="sponsor_level" defaultValue="">
          <option value="">None</option>
          {SPONSOR_LEVELS.map((l) => (
            <option key={l} value={l}>
              {label(l)}
            </option>
          ))}
        </select>
      </label>
      {state.message && (
        <p className="error" role="alert">
          {state.message}{" "}
          {state.existingId && (
            <Link href={`/attendees/${state.existingId}`} prefetch={false}>
              Open their page
            </Link>
          )}
        </p>
      )}
      <div className="row">
        <button disabled={pending}>{pending ? "Adding…" : "Add person"}</button>
      </div>
    </form>
  );
}
