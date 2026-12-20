"use client";

import { useActionState } from "react";
import { label, type Attendee } from "@/lib/attendee";
import { ATTENDEE_TYPES, SPONSOR_LEVELS } from "@/lib/import";
import { removeAttendee, saveAttendee, type EditState } from "./actions";

export function EditForm({ a }: { a: Attendee }) {
  const [state, save, saving] = useActionState(saveAttendee, {} as EditState);
  return (
    <form action={save} className="stack">
      <input type="hidden" name="id" value={a.id} />
      <label>
        Name
        <input name="name" required maxLength={200} defaultValue={a.name} autoComplete="off" />
      </label>
      <label>
        Email
        <input name="email" type="email" maxLength={200} defaultValue={a.email ?? ""} autoComplete="off" />
      </label>
      <label>
        Company or school
        <input name="organization" maxLength={200} defaultValue={a.organization ?? ""} autoComplete="off" />
      </label>
      <label>
        Role or ticket type
        <input name="ticket_type" maxLength={200} defaultValue={a.ticket_type ?? ""} autoComplete="off" />
      </label>
      <fieldset>
        <legend className="muted">Type</legend>
        <div className="row checks">
          {ATTENDEE_TYPES.map((t) => (
            <label key={t} className="check">
              <input type="checkbox" name="types" value={t} defaultChecked={a.types.includes(t)} />
              {label(t)}
            </label>
          ))}
        </div>
      </fieldset>
      <label>
        Sponsor level (only kept for sponsors)
        <select name="sponsor_level" defaultValue={a.sponsor_level ?? ""}>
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
          {state.message}
        </p>
      )}
      <div className="row">
        <button disabled={saving}>{saving ? "Saving…" : "Save changes"}</button>
        <a href={`/attendees/${a.id}`}>Cancel</a>
      </div>
    </form>
  );
}

export function RemoveForm({ a }: { a: Attendee }) {
  const [state, remove, removing] = useActionState(removeAttendee, {} as EditState);
  return (
    <form action={remove} className="stack">
      <input type="hidden" name="id" value={a.id} />
      <h2>Remove this person</h2>
      <p>
        This deletes {a.name} and their check-in record for good. Use it for duplicates or people added by mistake. It cannot be undone, and
        their QR code stops working.
      </p>
      <label className="check">
        <input type="checkbox" name="confirmed" />
        Yes, remove {a.name}
      </label>
      {state.message && (
        <p className="error" role="alert">
          {state.message}
        </p>
      )}
      <div className="row">
        <button className="secondary" disabled={removing}>
          {removing ? "Removing…" : "Remove person"}
        </button>
      </div>
    </form>
  );
}
