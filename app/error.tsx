"use client";

export default function ErrorPage() {
  return (
    <main className="wrap section stack">
      <h1 className="h2">This page didn’t load</h1>
      <p>Check your connection and try again. Nothing you saved earlier is lost.</p>
      <p><button className="btn" onClick={() => location.reload()}>Try again</button></p>
    </main>
  );
}
