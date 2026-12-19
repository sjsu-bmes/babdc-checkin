import { notFound } from "next/navigation";
import { requireViewer } from "@/lib/viewer";
import { Header } from "../header";
import { Scanner } from "./scanner";

export default async function Scan() {
  const { email, role } = await requireViewer();
  if (!role) notFound();
  return (
    <>
      <Header email={email} role={role} current="scan" />
      <main className="narrow">
        <p className="eyebrow">Check-in</p>
        <h1>Scan a code</h1>
        <Scanner />
      </main>
    </>
  );
}
