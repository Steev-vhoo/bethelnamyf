import Link from "next/link";

export default function NotFound() {
  return (
    <main className="wrap section stack">
      <h1 className="h2">We can’t find that page</h1>
      <p><Link href="/" className="btn">Go to the home page</Link></p>
    </main>
  );
}
