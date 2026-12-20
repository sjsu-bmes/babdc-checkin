import { notFound } from "next/navigation";
import type { Attendee } from "@/lib/attendee";
import { requireViewer } from "@/lib/viewer";
import { Header } from "../../../header";
import { EditForm, RemoveForm } from "./form";

export default async function EditAttendee({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, email, role } = await requireViewer();
  if (role !== "lead") notFound();

  const { data } = await supabase.from("attendees").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const a = data as Attendee;

  return (
    <>
      <Header email={email} role={role} />
      <main>
        <p className="eyebrow">Leads only</p>
        <h1>Edit {a.name}</h1>
        <EditForm a={a} />
        <hr />
        <RemoveForm a={a} />
      </main>
    </>
  );
}
