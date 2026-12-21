import { label } from "@/lib/attendee";
import { requireViewer } from "@/lib/viewer";
import { Header } from "./header";
import { SearchForm } from "./search-form";

type Count = { kind: string; total: number; checked_in: number; badges: number };

export default async function Home({ searchParams }: { searchParams: Promise<{ note?: string }> }) {
  const { note } = await searchParams;
  const { supabase, email, role } = await requireViewer();
  const { data } = role ? await supabase.rpc("attendance_counts") : { data: null };
  const counts = (data ?? []) as Count[];
  const all = counts.find((c) => c.kind === "all");
  return (
    <>
      <Header email={email} role={role} />
      <main>
        {role ? (
          <>
            <p className="eyebrow">Check-in</p>
            <h1>Find an attendee</h1>
            {note === "password" && <p className="success">Password changed.</p>}
            {note === "removed" && <p className="success">Person removed.</p>}
            <SearchForm />
            {all && (
              <section className="card stack tally-card" aria-label="Progress so far">
                <p className="eyebrow">So far</p>
                <p className="tally">
                  <strong>{Number(all.checked_in)}</strong> of {Number(all.total)} checked in · <strong>{Number(all.badges)}</strong> badges given
                </p>
                <details>
                  <summary>By type</summary>
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Type</th>
                          <th>People</th>
                          <th>Checked in</th>
                          <th>Badges</th>
                        </tr>
                      </thead>
                      <tbody>
                        {counts
                          .filter((c) => c.kind !== "all")
                          .map((c) => (
                            <tr key={c.kind}>
                              <td>{label(c.kind)}</td>
                              <td>{Number(c.total)}</td>
                              <td>{Number(c.checked_in)}</td>
                              <td>{Number(c.badges)}</td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="muted">People with two types are counted in both rows.</p>
                </details>
              </section>
            )}
          </>
        ) : (
          <>
            <h1>Waiting for approval</h1>
            <p>A lead has to approve your account before you can see anything. Reload once they have.</p>
          </>
        )}
      </main>
    </>
  );
}
