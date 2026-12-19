import { requireViewer } from "@/lib/viewer";
import { Header } from "./header";
import { SearchForm } from "./search-form";

export default async function Home() {
  const { email, role } = await requireViewer();
  return (
    <>
      <Header email={email} role={role} />
      <main>
        {role ? (
          <>
            <p className="eyebrow">Check-in</p>
            <h1>Find an attendee</h1>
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
