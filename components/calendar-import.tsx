"use client";

import { useState } from "react";
import { importCalendar } from "@/app/actions";
import { readCalendar } from "@/lib/calendar";
import { longDate, when } from "@/lib/format";
import { Check, Field, Hidden } from "./ui";

export function CalendarImport({ year: first }: { year: number }) {
  const [year, setYear] = useState(first);
  const [file, setFile] = useState("");
  const found = file ? readCalendar(file, year) : null;
  const open = found?.rows.filter((r) => r.to_confirm).length ?? 0;
  return (
    <>
      <div className="card">
        <p>In Google Sheets, open the calendar and choose File, Download, Comma-separated values (.csv). Then choose that file here. Nothing is saved until you press Add.</p>
        <div className="pair">
          <Field label="Year"><input type="number" min={2020} max={2100} value={year} onChange={(e) => setYear(Number(e.target.value))} /></Field>
          <Field label="Calendar file"><input type="file" accept=".csv,text/csv" onChange={async (e) => setFile((await e.target.files?.[0]?.text()) ?? "")} /></Field>
        </div>
      </div>
      {found && found.problems.length > 0 && (
        <div className="notice notice-bad" role="alert"><p>Fix these in the Sheet, then choose the file again:</p><ul>{found.problems.map((p) => <li key={p}>{p}</li>)}</ul></div>
      )}
      {found && found.rows.length > 0 && (
        <div className="card">
          <h2>{found.rows.length} programmes found</h2>
          {found.problems.length === 0 && (
            <form action={importCalendar} className="form">
              <Hidden year={String(year)} file={file} />
              <Check name="publish">Publish them on the site now{open > 0 && `, except the ${open} marked To confirm`}</Check>
              <p className="muted small">Lead people and notes stay in the Executive area. Any programme already here with the same date and title is left as it is.</p>
              <button className="btn">Add {found.rows.length} programmes</button>
            </form>
          )}
          <div className="tablewrap"><table>
            <thead><tr><th scope="col">Date</th><th scope="col">Programme</th><th scope="col">When and where</th><th scope="col">Lead</th><th scope="col">Status</th></tr></thead>
            <tbody>{found.rows.map((r) => <tr key={r.held_on + r.title}><td>{longDate(r.held_on)}</td><td><b>{r.title}</b></td><td>{[when(r), r.venue].filter(Boolean).join(", ")}</td><td>{r.lead}</td><td>{r.to_confirm ? "To confirm" : "Planned"}</td></tr>)}</tbody>
          </table></div>
          {found.skipped.length > 0 && <><h3>Left out: weeks with no MYF programme</h3><ul>{found.skipped.map((s) => <li key={s}>{s}</li>)}</ul></>}
        </div>
      )}
    </>
  );
}
