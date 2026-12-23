"use client";

import { useState } from "react";
import { Field } from "./ui";

/** One reading per line, with a shortcut for a whole book. */
export function Readings() {
  const [book, setBook] = useState("");
  const [chapters, setChapters] = useState("");
  const [text, setText] = useState("");
  const n = Math.min(150, Math.floor(Number(chapters)) || 0);
  return (
    <>
      <div className="pair">
        <Field label="Book"><input value={book} onChange={(e) => setBook(e.target.value)} placeholder="Mark" maxLength={40} /></Field>
        <Field label="How many chapters"><input type="number" min={1} max={150} value={chapters} onChange={(e) => setChapters(e.target.value)} /></Field>
      </div>
      <p><button type="button" className="btn btn-small btn-line" disabled={!book.trim() || n < 1} onClick={() => setText(Array.from({ length: n }, (_, i) => `${book.trim()} ${i + 1}`).join("\n"))}>Fill in a chapter a day</button></p>
      <Field label="Readings, one line for each day"><textarea name="readings" rows={6} required value={text} onChange={(e) => setText(e.target.value)} placeholder={"Mark 1\nMark 2"} /></Field>
    </>
  );
}
