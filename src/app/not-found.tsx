import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Page not found | Fenil Khatri" };

export default function NotFound() {
  return (
    <main className="lost">
      <h1 className="display">
        Nothing here. <span>Just dust.</span>
      </h1>
      <p className="lead">The page you asked for doesn’t exist, or it moved. The front page still works.</p>
      <Link href="/" className="button">
        Go to the front page
      </Link>
    </main>
  );
}
