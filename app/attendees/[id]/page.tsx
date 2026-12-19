import { notFound } from "next/navigation";
import { label, type Attendee } from "@/lib/attendee";
import { requireViewer } from "@/lib/viewer";
import { Header } from "../../header";

function when(value: string | null) {
  if (!value) return "Not yet";
  return new Date(value).toLocaleString("en-US", { timeZone: "America/Los_Angeles" });
}

export default async function AttendeePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, email, role } = await requireViewer();
  if (!role) notFound();

  const { data } = await supabase.from("attendees").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const a = data as Attendee;

  const details: [string, string | null][] = [
    ["Type", a.types.map(label).join(", ")],
    ["Sponsor level", a.sponsor_level && label(a.sponsor_level)],
    ["Ticket type", a.ticket_type],
    ["Company or school", a.organization],
    ["Email", a.email ?? "None on file"],
    ["Checked in", when(a.checked_in_at)],
    ["Badge picked up", when(a.badge_picked_up_at)],
  ];

  return (
    <>
      <Header email={email} role={role} />
      <main>
        <h1>{a.name}</h1>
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
      </main>
    </>
  );
}
