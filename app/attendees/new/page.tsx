import Link from "next/link";
import { notFound } from "next/navigation";
import { requireViewer } from "@/lib/viewer";
import { Header } from "../../header";
import { AddPersonForm } from "./form";

export default async function NewAttendee() {
  const { email, role } = await requireViewer();
  if (role !== "lead") notFound();

  return (
    <>
      <Header email={email} role={role} current="import" />
      <main>
        <p className="eyebrow">Leads only</p>
        <h1>Add a person</h1>
        <p>
          For people who did not register through the payment system, such as invited speakers and panelists. Many at once? Use{" "}
          <Link href="/import">Import</Link> instead.
        </p>
        <AddPersonForm />
      </main>
    </>
  );
}
