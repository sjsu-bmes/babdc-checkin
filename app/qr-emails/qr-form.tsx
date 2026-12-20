"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { label } from "@/lib/attendee";
import { countWaiting, sendBatch, sendTest, type SendState } from "./actions";

export type GroupCount = { kind: string; total: number; withEmail: number; sent: number };

// Paid attendees and poster presenters are the groups decided so far.
const defaultOn = ["attendee", "poster_presenter"];

export function QrForm({ groups }: { groups: GroupCount[] }) {
  const [chosen, setChosen] = useState<string[]>(defaultOn);
  const [waiting, setWaiting] = useState<number | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [test, setTest] = useState<SendState>({});
  const [testing, startTest] = useTransition();
  const [counting, startCount] = useTransition();
  const [state, send, sending] = useActionState(sendBatch, {} as SendState);

  // Count again whenever the groups change, and after each send.
  const sentKey = groups.map((g) => g.sent).join(",");
  useEffect(() => {
    startCount(async () => setWaiting(await countWaiting(chosen)));
  }, [chosen, sentKey]);

  function toggle(kind: string) {
    setConfirmed(false);
    setChosen((now) => (now.includes(kind) ? now.filter((k) => k !== kind) : [...now, kind]));
  }

  return (
    <div className="stack">
      <section className="stack step">
        <h2>1. Send yourself a test</h2>
        <p className="muted">It goes to your own address and shows how the real email looks. The QR code in it belongs to nobody.</p>
        <div className="row">
          <button
            className="secondary"
            disabled={testing}
            onClick={() => startTest(async () => setTest(await sendTest()))}
          >
            {testing ? "Sending…" : "Send me a test"}
          </button>
        </div>
        {test.message && (
          <p className={test.problem ? "error" : "success"} role="status">
            {test.message}
          </p>
        )}
      </section>

      <section className="stack step">
        <h2>2. Choose who gets one</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Send</th>
                <th>Group</th>
                <th>People</th>
                <th>With an email</th>
                <th>Already sent</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((g) => (
                <tr key={g.kind}>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`Include ${label(g.kind)}`}
                      checked={chosen.includes(g.kind)}
                      onChange={() => toggle(g.kind)}
                    />
                  </td>
                  <td>{label(g.kind)}</td>
                  <td>{g.total}</td>
                  <td>{g.withEmail}</td>
                  <td>{g.sent}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="muted">
          People with two types are counted in both. Volunteers, leads, advisors, sponsors and guests are off by default because they are
          not getting QR codes right now.
        </p>
      </section>

      <form action={send} className="stack step">
        <h2>3. Send</h2>
        {chosen.map((kind) => (
          <input key={kind} type="hidden" name="types" value={kind} />
        ))}
        <p>
          <strong>{counting || waiting === null ? "…" : waiting}</strong> {waiting === 1 ? "person is" : "people are"} waiting for an email in
          these groups.
        </p>
        <label>
          How many to send now
          <input name="batch" type="number" min={1} max={100} defaultValue={50} />
          <span className="muted hint">
            The free email plan allows about 100 a day, shared with the website. Send a batch, then the next after midnight (Pacific) if
            you need to.
          </span>
        </label>
        <label className="check">
          <input type="checkbox" name="confirmed" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
          I sent myself a test and it looked right
        </label>
        <div className="row">
          <button disabled={sending || !confirmed || !waiting || chosen.length === 0}>{sending ? "Sending… keep this page open" : "Send emails"}</button>
        </div>
        {state.message && (
          <p className={state.problem ? "error" : "success"} role="status">
            {state.message}
          </p>
        )}
      </form>
    </div>
  );
}
