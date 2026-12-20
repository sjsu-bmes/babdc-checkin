import Link from "next/link";
import { notFound } from "next/navigation";
import { requireViewer } from "@/lib/viewer";
import { Header } from "../header";
import { Importer } from "./importer";

export default async function Import() {
  const { email, role } = await requireViewer();
  if (role !== "lead") notFound();

  return (
    <>
      <Header email={email} role={role} current="import" />
      <main>
        <p className="eyebrow">Leads only</p>
        <h1>Import attendees</h1>
        <p>
          Adding one person by hand, like an invited speaker? <Link href="/attendees/new">Add a person</Link>.
        </p>
        <Importer />
      </main>
    </>
  );
}
