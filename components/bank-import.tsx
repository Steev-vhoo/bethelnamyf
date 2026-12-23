"use client";

import { useState } from "react";
import { importBank } from "@/app/actions";
import { readBank } from "@/lib/bank";
import { longDate } from "@/lib/format";
import { Field, Hidden } from "./ui";
import { Way } from "./way";

export function BankImport({ here }: { here: string[] }) {
  const [file, setFile] = useState("");
  const found = file ? readBank(file) : null;
  const old = (c: { title: string; starts_on: string }) => here.includes(c.starts_on.slice(0, 4) + c.title.toLowerCase());
  const fresh = found?.list.filter((c) => !old(c)).length ?? 0;
  return (
    <>
      <div className="card">
        <p>Choose the bank, saved as a CSV file. Nothing is saved until you press Add. Everything goes in as a draft, so you can check it before members see it.</p>
        <Field label="Bank file"><input type="file" accept=".csv,text/csv" onChange={async (e) => setFile((await e.target.files?.[0]?.text()) ?? "")} /></Field>
        <details><summary>Make your own bank</summary><p>Use these headings: Challenge, Type, Who takes part, Starts, Ends, Description, Reading or question, Answer 1, Answer 2, Answer 3, Answer 4, Right answer. Give each reading or question its own row. Fill in the challenge’s details on its first row only.</p></details>
      </div>
      {found && found.problems.length > 0 && (
        <div className="notice notice-bad" role="alert"><p>Fix these in the file, then choose it again:</p><ul>{found.problems.slice(0, 20).map((p) => <li key={p}>{p}</li>)}</ul>{found.problems.length > 20 && <p>And {found.problems.length - 20} more.</p>}</div>
      )}
      {found && found.list.length > 0 && !found.problems.length && (
        <div className="card">
          <h2>{found.list.length} {found.list.length === 1 ? "challenge" : "challenges"} found</h2>
          {fresh > 0 ? <form action={importBank}><Hidden file={file} /><button className="btn">Add {fresh} as {fresh === 1 ? "a draft" : "drafts"}</button></form> : <p>They are all here already, so there is nothing to add.</p>}
          <ul className="list">{found.list.map((c) => (
            <li key={c.title}><details className="grow"><summary>{c.title}</summary>
              <ol className="list">{c.steps.map((s, i) => <li key={i}><div><b>{s.title}</b>{s.correct && <p className="muted small">Answer: {s.choices[s.correct - 1]}</p>}</div></li>)}</ol></details>
              <span className="muted small">{c.kind === "quiz" ? "Quiz" : "Reading"}, {longDate(c.starts_on)}</span><Way mode={c.mode} />{old(c) && <span className="badge badge-wait">Already here</span>}</li>
          ))}</ul>
        </div>
      )}
    </>
  );
}
