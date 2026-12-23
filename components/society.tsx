import { rows } from "@/lib/db";
import type { Officer, Picture, Society } from "@/lib/types";

export const Photo = ({ id, alt, className }: { id: string; alt: string; className?: string }) =>
  // eslint-disable-next-line @next/next/no-img-element
  <img src={`/photo/${id}`} alt={alt} className={className} loading="lazy" />;

/** A picture from public/photos, used until the fellowship adds its own. */
export const Still = ({ name, alt }: { name: string; alt: string }) =>
  // eslint-disable-next-line @next/next/no-img-element
  <img src={`/photos/${name}.jpg`} alt={alt} loading="lazy" />;

export const albumOf = (id: string, most: number) =>
  rows<Picture>`select id, alt from pictures where society_id = ${id} and in_album order by created_at desc limit ${most}`;

export const Directions = ({ s, className = "btn btn-line" }: { s: Society; className?: string }) =>
  s.map_url && <a href={s.map_url} className={className} target="_blank" rel="noopener noreferrer">Get directions</a>;

export function Theme({ s }: { s: Society }) {
  if (!s.theme) return null;
  return (
    <section className="section theme">
      <div className="wrap stack centre">
        <p className="tag">Our theme{s.theme_year && ` for ${s.theme_year}`}</p>
        <h2 className="big">{s.theme}</h2>
        {s.scripture && <p>{s.scripture}</p>}
        {s.hymn && <p><b>Theme hymn: {s.hymn}</b></p>}
      </div>
    </section>
  );
}

export async function Executives({ s }: { s: Society }) {
  const team = await rows<Officer>`select * from officers where society_id = ${s.id} order by position, created_at`;
  if (!team.length) return null;
  return (
    <section className="section wrap stack" id="executives">
      <p className="tag">{s.name}</p>
      <h2 className="big">Meet the executives</h2>
      <ul className="team">{team.map((o) => (
        <li key={o.id}>{o.picture_id ? <Photo id={o.picture_id} alt="" /> : <span className="noface" aria-hidden="true">{o.name.replace(/^(Bro|Sis|Rev|Mr|Mrs|Miss|Ms|Dr)\.?\s+/i, "")[0]}</span>}<b>{o.name}</b><span>{o.post}</span></li>
      ))}</ul>
    </section>
  );
}

export function PhotoStrip({ pictures }: { pictures: Picture[] }) {
  if (!pictures.length) return null;
  return <section className="strip" aria-label="Photos">{pictures.map((p) => <Photo key={p.id} id={p.id} alt={p.alt} />)}</section>;
}
