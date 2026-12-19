import { notFound } from "next/navigation";
import { label } from "@/lib/attendee";
import { requireViewer, type Role } from "@/lib/viewer";
import { rejectAccount, setApprovalNotices, setRole } from "../actions";
import { Header } from "../header";

type Account = { user_id: string; email: string; confirmed: boolean; role: Role | null; approval_notices: boolean };

const roles: Role[] = ["registration", "advisor", "lead"];

export default async function Accounts({ searchParams }: { searchParams: Promise<{ failed?: string }> }) {
  const { failed } = await searchParams;
  const { supabase, userId, email, role } = await requireViewer();
  if (role !== "lead") notFound();

  const { data, error } = await supabase.rpc("list_accounts");
  if (error) throw new Error("Could not load accounts");
  const accounts = data as Account[];

  return (
    <>
      <Header email={email} role={role} current="accounts" />
      <main>
        <p className="eyebrow">Leads only</p>
        <h1>Staff accounts</h1>
        {failed && <p className="error">That change did not go through.</p>}
        <ul className="cards">
          {accounts.map((a) => (
            <li key={a.user_id}>
              <strong>{a.email}</strong>
              <div className="muted">
                {a.role ? label(a.role) : a.confirmed ? "Waiting for approval" : "Email not confirmed"}
              </div>
              {a.role === "lead" && (
                <form action={setApprovalNotices} className="row">
                  <input type="hidden" name="userId" value={a.user_id} />
                  <input type="hidden" name="enabled" value={String(!a.approval_notices)} />
                  <span>Approval emails: {a.approval_notices ? "On" : "Off"}</span>
                  <button className="secondary">{a.approval_notices ? "Turn off" : "Turn on"}</button>
                </form>
              )}
              {a.user_id !== userId && (
                <div className="row">
                  {a.confirmed && (
                    <form action={setRole} className="row">
                      <input type="hidden" name="userId" value={a.user_id} />
                      <select name="role" aria-label={`Group for ${a.email}`} defaultValue={a.role ?? "registration"}>
                        {roles.map((r) => (
                          <option key={r} value={r}>
                            {label(r)}
                          </option>
                        ))}
                      </select>
                      <button>{a.role ? "Change" : "Approve"}</button>
                    </form>
                  )}
                  <form action={a.role ? setRole : rejectAccount}>
                    <input type="hidden" name="userId" value={a.user_id} />
                    <button className="secondary">{a.role ? "Remove access" : "Reject"}</button>
                  </form>
                </div>
              )}
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}
