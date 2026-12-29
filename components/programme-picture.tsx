"use client";

import { useEffect, useState } from "react";
import type { Picture } from "@/lib/types";
import { PhotoInput } from "./photo-input";
import { Check, Field } from "./ui";

/** The picture part of the programme form: upload one, choose from the album, or remove it. */
export function ProgrammePicture({ now, album }: { now: string | null; album: Picture[] }) {
  const [fresh, setFresh] = useState("");
  const [chosen, setChosen] = useState("");
  useEffect(() => () => URL.revokeObjectURL(fresh), [fresh]);
  const shown = fresh || (chosen || now ? `/photo/${chosen || now}` : "");
  return (
    <fieldset className="picture-field">
      <legend>Picture</legend>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {shown && <img src={shown} alt={fresh || chosen ? "The new picture" : "The picture on the site now"} />}
      <Field label={now ? "Upload a new picture" : "Upload a picture"} hint="A flyer or photo, JPG or PNG. People can open it in full on the site"><PhotoInput onPick={(file) => setFresh(file ? URL.createObjectURL(file) : "")} /></Field>
      {fresh && <Check name="agreed" required>Anyone shown in it has agreed</Check>}
      {!fresh && album.length > 0 && (
        <Field label="Or choose from the album"><select name="picture_id" value={chosen} onChange={(e) => setChosen(e.target.value)}><option value="">{now ? "Keep the picture above" : "No picture"}</option>{album.map((x) => <option key={x.id} value={x.id}>{x.alt}</option>)}</select></Field>
      )}
      {now && !fresh && !chosen && <Check name="no_picture">Remove this picture from the programme</Check>}
    </fieldset>
  );
}
