import { notFound } from "next/navigation";
import { label } from "@/lib/attendee";
import { requireViewer } from "@/lib/viewer";
import { Header } from "../header";

type Row = { company: string; level: string; allowance: number; contacts: number; registered: number };

export default async function Sponsors() {
  const { supabase, email, role } = await requireViewer();
  if (role !== "lead") notFound();

  const { data, error } = await supabase.rpc("sponsor_allowances");
  if (error) throw new Error("Could not load the sponsors");
  const rows = (data as Row[]).map((r) => ({ ...r, contacts: Number(r.contacts), registered: Number(r.registered) }));

  return (
    <>
      <Header email={email} role={role} current="sponsors" />
      <main>
        <p className="eyebrow">Leads only</p>
        <h1>Sponsor registrations</h1>
        <p>
          Sponsors get complimentary registrations by tier: Diamond 6, Platinum 4, Gold 3, Silver 2. This compares each sponsor with the
          other people listed under the same company name. Paid registrations from that company are counted too, and a company spelled
          differently is missed, so treat a flag as a prompt to check.
        </p>
        {rows.length === 0 ? (
          <p className="muted">No sponsors with a level and a company yet. Import the sponsor sheet first.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Company</th>
                  <th>Tier</th>
                  <th>Allowed</th>
                  <th>Listed</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.company}>
                    <td>{r.company}</td>
                    <td>{label(r.level)}</td>
                    <td>{r.allowance}</td>
                    <td>{r.registered}</td>
                    <td>{r.registered > r.allowance ? `${r.registered - r.allowance} over: check` : "Within the allowance"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </>
  );
}
