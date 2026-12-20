import { notFound } from "next/navigation";
import { emailIsSetUp } from "@/lib/qr-email";
import { requireViewer } from "@/lib/viewer";
import { Header } from "../header";
import { QrForm, type GroupCount } from "./qr-form";

// A batch of emails is sent one at a time, which takes a while.
export const maxDuration = 60;

export default async function QrEmails() {
  const { supabase, email, role } = await requireViewer();
  if (role !== "lead") notFound();

  const { data, error } = await supabase.rpc("qr_email_counts");
  if (error) throw new Error("Could not load the counts");
  const groups = (data as { kind: string; total: number; with_email: number; sent: number }[]).map<GroupCount>((g) => ({
    kind: g.kind,
    total: Number(g.total),
    withEmail: Number(g.with_email),
    sent: Number(g.sent),
  }));

  return (
    <>
      <Header email={email} role={role} current="qr" />
      <main>
        <p className="eyebrow">Leads only</p>
        <h1>Email QR codes</h1>
        <p>
          Each email has one person&apos;s QR code, and nothing else about them. Send yourself a test first. Nothing is sent until you
          press Send, and nobody is emailed twice.
        </p>
        {!emailIsSetUp() && <p className="error">Email is not set up on this site, so nothing can be sent.</p>}
        <QrForm groups={groups} />
      </main>
    </>
  );
}
