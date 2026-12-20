import { requireViewer } from "@/lib/viewer";
import { Header } from "./header";
import { SearchForm } from "./search-form";

export default async function Home({ searchParams }: { searchParams: Promise<{ note?: string }> }) {
  const { note } = await searchParams;
  const { email, role } = await requireViewer();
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
