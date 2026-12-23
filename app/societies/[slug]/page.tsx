import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Art, Edge } from "@/components/art";
import { Clip } from "@/components/clip";
import { Motion, PauseMotion } from "@/components/motion";
import { Site } from "@/components/site";
import { Directions, Executives, Photo, PhotoStrip, Theme, albumOf } from "@/components/society";
import { rows } from "@/lib/db";
import type { Society } from "@/lib/types";

type Props = { params: Promise<{ slug: string }> };
const find = cache(async (slug: string) => (await rows<Society>`select * from societies where slug = ${slug}`)[0]);

export async function generateMetadata({ params }: Props) {
  return { title: (await find((await params).slug))?.name ?? "Not found" };
}

export default async function SocietyPage({ params }: Props) {
  const s = await find((await params).slug);
  if (!s) notFound();
  const pictures = await albumOf(s.id, 12);
  return (
    <Site>
      <Motion />
      <div className="home">
      <section className="section mist sides"><Art of="arcs" /><Art of="arcs" /><PauseMotion /><div className="wrap about">
        <div className="about-photo">{pictures[0] ? <Photo id={pictures[0].id} alt={pictures[0].alt} /> : <Clip name="singing" alt="Friends singing in church" />}</div>
        <div className="stack start">
          {s.circuit && <p className="tag">{s.circuit}</p>}
          <h1 className="big">{s.name}</h1>
          {s.about && <p className="lead">{s.about}</p>}
          {s.meets && <p><b>When we meet:</b> {s.meets}</p>}
          <div className="row">{s.slug === "bethel" && <><Link href="/programmes" className="btn">See programmes</Link><Link href="/join" className="btn btn-line">Join Bethel MYF</Link></>}<Directions s={s} /></div>
        </div>
      </div></section>
      {s.theme && <Edge to="yellow" />}
      <Theme s={s} />
      <Executives s={s} />
      <PhotoStrip pictures={pictures.slice(1)} />
      </div>
    </Site>
  );
}
