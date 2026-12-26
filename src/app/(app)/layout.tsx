import Link from "next/link";
import { signOutAction } from "@/app/actions";
import { Nav } from "@/components/nav";
import { Wordmark } from "@/components/ui";
import { requireUser } from "@/lib/auth";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <>
      <header className="topbar">
        <div className="wrap">
          <Link href="/"><Wordmark /></Link>
          <Nav />
          <form action={signOutAction}><button className="text-button" title={`Signed in as ${user.name}`}>Sign out</button></form>
        </div>
      </header>
      <main>{children}</main>
    </>
  );
}
