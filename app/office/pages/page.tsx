import Link from "next/link";
import { Icon } from "@/components/icon";
import { addOfficer, addPicture, addSociety, listSociety, removeOfficer, removePicture, saveOfficer, saveSociety } from "@/app/actions";
import { Office } from "@/components/office";
import { PhotoInput } from "@/components/photo-input";
import { Photo, initial } from "@/components/society";
import { Check, Empty, Field, Hidden, one, type Search } from "@/components/ui";
import { rows } from "@/lib/db";
import { requireExecutive } from "@/lib/session";
import type { Officer, Picture, Society } from "@/lib/types";

export const metadata = { title: "Public pages" };

export default async function Pages({ searchParams }: { searchParams: Search }) {
  const me = await requireExecutive();
  const asked = one((await searchParams).society);
  const all = await rows<Society>`select * from societies order by created_at`;
  const s = all.find((x) => x.id === asked) ?? all[0];
  const [officers, pictures] = await Promise.all([
    rows<Officer>`select * from officers where society_id = ${s.id} order by position, created_at`,
    rows<Picture>`select id, alt from pictures where society_id = ${s.id} and in_album order by created_at desc`,
  ]);
  return (
    <Office title="Public pages" intro={`${s.name}. What you save here shows on the site straight away.`} current="/office/pages" search={searchParams}
      action={me.superAdmin && <form action={listSociety}><Hidden society_id={s.id} listed={s.listed ? "no" : "yes"} /><button className={`btn ${s.listed ? "btn-line" : ""}`}>{s.listed ? "Hide this society" : "Show on the site"}</button></form>}>
      {all.length > 1 && <div className="row">{all.map((x) => <Link key={x.id} href={`/office/pages?society=${x.id}`} className={`btn btn-small ${x.id === s.id ? "btn-dark" : "btn-line"}`} aria-current={x.id === s.id ? "true" : undefined}>{x.name}{!x.listed && " (hidden)"}</Link>)}</div>}
      <div className="grid">
        <form action={saveSociety} className="card" key={s.id}>
          <Hidden society_id={s.id} />
          <h2><Icon of="page" />About and theme</h2>
          <div className="pair"><Field label="Name"><input name="name" required maxLength={80} defaultValue={s.name} /></Field><Field label="Circuit"><input name="circuit" maxLength={80} defaultValue={s.circuit ?? ""} /></Field></div>
          <Field label="About us"><textarea name="about" rows={5} maxLength={1200} defaultValue={s.about ?? ""} /></Field>
          <Field label="When and where you meet"><input name="meets" maxLength={160} defaultValue={s.meets ?? ""} /></Field>
          <Field label="Map link" hint="From Google Maps: Share, then Copy link"><input name="map_url" type="url" pattern="https://.*" maxLength={500} defaultValue={s.map_url ?? ""} /></Field>
          <div className="pair"><Field label="Theme"><input name="theme" maxLength={160} defaultValue={s.theme ?? ""} /></Field><Field label="Year"><input name="theme_year" type="number" min={2000} max={2100} defaultValue={s.theme_year ?? ""} /></Field></div>
          <div className="pair"><Field label="Scripture"><input name="scripture" maxLength={300} defaultValue={s.scripture ?? ""} /></Field><Field label="Theme hymn"><input name="hymn" maxLength={120} defaultValue={s.hymn ?? ""} /></Field></div>
          <p className="muted small">The theme shows once it is filled in.</p>
          <button className="btn">Save</button>
        </form>
        <div className="card">
          <h2><Icon of="people" />Executives</h2>
          {officers.length ? <ul className="list">{officers.map((o) => (
            <li key={o.id} className="person">
              {o.picture_id ? <Photo id={o.picture_id} alt="" className="round" /> : <span className="round noface" aria-hidden="true">{initial(o.name)}</span>}
              <div><b>{o.name}</b><p className="muted small">{o.post}</p></div>
              <details key={`${o.name}${o.post}${o.position}${o.picture_id}`}><summary aria-label={`Change ${o.name}`}><Icon of="pencil" />Change</summary>
                <form action={saveOfficer} className="form"><Hidden id={o.id} society_id={s.id} />
                  <div className="pair"><Field label="Name"><input name="name" required maxLength={80} defaultValue={o.name} /></Field><Field label="Post"><input name="post" required maxLength={60} defaultValue={o.post} /></Field></div>
                  <Field label="Order" hint="1 shows first"><input name="position" type="number" min={1} max={99} defaultValue={o.position} /></Field>
                  <Field label={o.picture_id ? "New photo" : "Photo"} hint={o.picture_id ? "Leave empty to keep this one" : undefined}><PhotoInput /></Field>
                  <Check name="agreed">They agreed to the new photo being shown</Check>
                  <button className="btn">Save changes</button>
                </form>
                <form action={removeOfficer}><Hidden id={o.id} society_id={s.id} /><button className="btn btn-small btn-line" aria-label={`Remove ${o.name}`}>Remove from the site</button></form>
              </details>
            </li>
          ))}</ul> : <Empty>None yet. The section shows once you add someone.</Empty>}
          <details><summary><Icon of="plus" />Add an executive</summary>
            <form action={addOfficer} className="form"><Hidden society_id={s.id} />
              <div className="pair"><Field label="Name"><input name="name" required maxLength={80} /></Field><Field label="Post"><input name="post" required maxLength={60} placeholder="President" /></Field></div>
              <Field label="Order" hint="1 shows first"><input name="position" type="number" min={1} max={99} defaultValue={officers.length + 1} /></Field>
              <Field label="Photo, if you have one" hint="Best with their face near the middle"><PhotoInput /></Field>
              <Check name="agreed" required>They agreed to be shown on the public site</Check>
              <button className="btn">Add executive</button>
            </form>
          </details>
        </div>
      </div>
      <div className="card">
        <h2><Icon of="eye" />Photos</h2>
        <details><summary><Icon of="plus" />Add a photo</summary>
          <form action={addPicture} className="form"><Hidden society_id={s.id} />
            <Field label="Photo"><PhotoInput required /></Field>
            <Field label="What does it show?" hint="For example, Members singing at Carols night"><input name="alt" required maxLength={160} /></Field>
            <Check name="agreed" required>Everyone who can be recognised is 18 or over and agreed to be shown</Check>
            <button className="btn">Add photo</button>
          </form>
        </details>
        {pictures.length ? <div className="photos">{pictures.map((p) => (
          <figure key={p.id}><Photo id={p.id} alt={p.alt} /><figcaption>{p.alt}</figcaption><form action={removePicture}><Hidden id={p.id} society_id={s.id} /><button className="btn btn-small btn-line" aria-label={`Remove photo: ${p.alt}`}>Remove</button></form></figure>
        ))}</div> : <Empty>No photos yet.</Empty>}
      </div>
      {me.superAdmin && <details className="card"><summary><Icon of="plus" />Add another society</summary><form action={addSociety} className="form">
        <p>This gives them a public page only. It stays hidden until you press Show on the site.</p>
        <div className="pair"><Field label="Name"><input name="name" required maxLength={80} placeholder="Calvary Society" /></Field><Field label="Circuit"><input name="circuit" maxLength={80} /></Field></div>
        <button className="btn">Add society</button></form></details>}
    </Office>
  );
}
