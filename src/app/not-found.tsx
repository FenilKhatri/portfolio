import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Page not found | Fenil Khatri" };

export default function NotFound() {
  return (
    <main className="relative flex min-h-svh flex-col items-start justify-center gap-6 px-(--pad)">
      <div aria-hidden="true" className="sky" />
      <h1 className="display text-[clamp(2.8rem,8.4vw,8rem)]">This key isn’t wired to anything.</h1>
      <p className="max-w-[30rem] text-[1.1875rem]">The page you asked for doesn’t exist, or it moved. The front page still works.</p>
      <Link href="/" className="cap cap-main">
        Go to the front page
      </Link>
    </main>
  );
}
