import Link from "next/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { label, type Attendee } from "@/lib/attendee";
import { requireViewer } from "@/lib/viewer";
import { setAttendance } from "../../actions";
import { emailQr } from "../../qr-emails/actions";
import { Header } from "../../header";

function when(value: string | null) {
  if (!value) return "Not yet";
  return new Date(value).toLocaleString("en-US", { timeZone: "America/Los_Angeles" });
}

export default async function AttendeePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ note?: string }>;
}) {
  const { id } = await params;
  const { note } = await searchParams;
  const { supabase, email, role } = await requireViewer();
  if (!role) notFound();

  const { data } = await supabase.from("attendees").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const a = data as Attendee;

  const { data: by } = await supabase.rpc("attendance_by", { target: a.id }).maybeSingle();
  const marks = by as { checked_in_by: string | null; badge_by: string | null } | null;
  const stamp = (at: string | null, who?: string | null) => (who ? `${when(at)} by ${who}` : when(at));
  // The code holds the random ID and nothing else. Leads only, for testing and for resending by hand.
  const qr = role === "lead" ? await QRCode.toDataURL(a.id, { width: 240, margin: 2 }) : null;

  const steps = [
    { step: "check_in", done: !!a.checked_in_at, mark: "Check in", undo: "Undo check-in" },
    { step: "badge", done: !!a.badge_picked_up_at, mark: "Give badge", undo: "Undo badge" },
  ];

  const details: [string, string | null][] = [
    ["Type", a.types.map(label).join(", ")],
    ["Sponsor level", a.sponsor_level && label(a.sponsor_level)],
    ["Ticket type", a.ticket_type],
    ["Company or school", a.organization],
    ["Email", a.email ?? "None on file"],
    ["Checked in", stamp(a.checked_in_at, marks?.checked_in_by)],
    ["Badge picked up", stamp(a.badge_picked_up_at, marks?.badge_by)],
  ];

  return (
    <>
      <Header email={email} role={role} />
      <main>
        <h1>{a.name}</h1>
        {note === "already" && <p className="error">Already recorded by someone else. Check the times below.</p>}
        {note === "failed" && <p className="error">That did not save. Try again.</p>}
        {note === "saved" && <p className="success">Saved.</p>}
        {note === "emailed" && <p className="success">QR code emailed.</p>}
        {note === "emailfailed" && <p className="error">The email did not send. Try again in a minute.</p>}
        {note === "noemail" && <p className="error">This person has no email on file.</p>}
        <div className="row">
          {steps.map((s) => (
            <form action={setAttendance} key={s.step}>
              <input type="hidden" name="id" value={a.id} />
              <input type="hidden" name="step" value={s.step} />
              <input type="hidden" name="done" value={String(!s.done)} />
              <button className={s.done ? "secondary" : undefined}>{s.done ? s.undo : s.mark}</button>
            </form>
          ))}
          <Link href="/scan">Scan next</Link>
          {role === "lead" && <Link href={`/attendees/${a.id}/edit`}>Edit</Link>}
        </div>
        <dl className="card">
          {details
            .filter(([, value]) => value)
            .map(([term, value]) => (
              <div key={term}>
                <dt>{term}</dt>
                <dd>{value}</dd>
              </div>
            ))}
        </dl>
        {role === "lead" && (
          <form action={emailQr} className="row">
            <input type="hidden" name="id" value={a.id} />
            <button className="secondary" disabled={!a.email}>
              {a.qr_emailed_at ? "Email QR code again" : "Email QR code"}
            </button>
            <span className="muted">
              {!a.email ? "No email on file." : a.qr_emailed_at ? `Last emailed ${when(a.qr_emailed_at)}.` : "Not emailed yet."}
            </span>
          </form>
        )}
        {qr && (
          <details>
            <summary>Show QR code</summary>
            <img src={qr} alt={`QR code for ${a.name}`} width={240} height={240} />
          </details>
        )}
      </main>
    </>
  );
}
