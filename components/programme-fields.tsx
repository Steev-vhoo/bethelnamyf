import type { Picture, Programme } from "@/lib/types";
import { ProgrammePicture } from "./programme-picture";
import { Field } from "./ui";

export function ProgrammeFields({ p, album }: { p?: Programme; album: Picture[] }) {
  return (
    <>
      <Field label="Title"><input name="title" required maxLength={120} defaultValue={p?.title} /></Field>
      <Field label="Short description" hint="Shown on the card"><input name="summary" maxLength={300} defaultValue={p?.summary ?? ""} /></Field>
      <Field label="Full details" hint="Shown when someone opens the programme. For example, what to bring, the speaker or the cost"><textarea name="details" rows={5} maxLength={3000} defaultValue={p?.details ?? ""} /></Field>
      <div className="pair">
        <Field label="Type"><select name="kind" defaultValue={p?.kind ?? "programme"}><option value="programme">Programme</option><option value="social">Social</option><option value="church">Church or holiday</option></select></Field>
        <Field label="Date"><input name="held_on" type="date" required defaultValue={p?.held_on} /></Field>
      </div>
      <div className="pair">
        <Field label="Start time"><input name="starts_at" type="time" defaultValue={p?.starts_at?.slice(0, 5) ?? ""} /></Field>
        <Field label="Or say when" hint="For example, Right after church"><input name="time_note" maxLength={80} defaultValue={p?.time_note ?? ""} /></Field>
      </div>
      <Field label="Venue"><input name="venue" maxLength={120} defaultValue={p?.venue ?? ""} list="venues" /></Field>
      <datalist id="venues"><option value="Makaria Dadzie Hall" /><option value="Multipurpose Court" /></datalist>
      <ProgrammePicture now={p?.picture_id ?? null} album={album} />
    </>
  );
}
