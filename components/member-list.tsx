"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Face, Reach } from "./face";
import { Icon } from "./icon";

export type Row = { id: string; name: string; phone: string | null; team: string | null; birthday: string; status: string };
const SHOW = [["", "Everyone"], ["active", "Active"], ["away", "Away"], ["waiting", "Waiting"], ["declined", "No longer members"]];

/** Members, found as you type. Search and filter sit behind their icons until they are wanted. */
export function MemberList({ all, first, find }: { all: Row[]; first: string; find: string }) {
  const [q, setQ] = useState(find), [open, setOpen] = useState(Boolean(find)), [status, setStatus] = useState(SHOW.some(([v]) => v === first) ? first : "");
  const menu = useRef<HTMLDialogElement>(null);
  const words = q.trim().toLowerCase();
  const list = all.filter((m) => (status ? m.status === status : m.status !== "declined") && `${m.name} ${m.team ?? ""} ${m.phone ?? ""} ${(m.phone ?? "").replace(/\s/g, "")}`.toLowerCase().includes(words));
  return (
    <div className="card">
      <div className="finder">
        <h2>{status ? SHOW.find(([v]) => v === status)![1] : "Everyone"} <small role="status">{list.length}<span className="sr"> shown</span></small></h2>
        <button type="button" className="round-btn" aria-label={open ? "Close search" : "Search members"} aria-expanded={open} onClick={() => { setOpen(!open); setQ(""); }}><Icon of={open ? "close" : "search"} /></button>
        <button type="button" className="round-btn" aria-label={`Filter members${status ? ", on" : ""}`} aria-haspopup="dialog" data-on={status ? "" : undefined} onClick={() => menu.current?.showModal()}><Icon of="filter" /></button>
      </div>
      {open && <input type="search" autoFocus={!find} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, team or phone" aria-label="Name, team or phone" />}
      <dialog ref={menu} className="sheet sheet-small" aria-label="Filter members" onClick={(e) => { if (e.target === e.currentTarget) menu.current?.close(); }}>
        <div className="sheet-in">
          <button type="button" className="sheet-shut" aria-label="Close" onClick={() => menu.current?.close()}><Icon of="close" /></button>
          <h2>Show</h2>
          <div className="choices">{SHOW.map(([v, t]) => (
            <button key={v} type="button" aria-pressed={status === v} onClick={() => { setStatus(v); menu.current?.close(); }}><span>{t}</span>{status === v ? <Icon of="tick" /> : <small>{all.filter((m) => (v ? m.status === v : m.status !== "declined")).length}</small>}</button>
          ))}</div>
        </div>
      </dialog>
      {list.length ? (
        <ul className="contacts">{list.map((m) => (
          <li key={m.id}>
            <Face name={m.name} />
            <div className="grow">
              <h3><Link href={`/office/members/${m.id}`} className="cover">{m.name}</Link>{m.status !== "active" && <span className={`badge ${m.status === "waiting" ? "badge-wait" : ""}`}>{SHOW.find(([v]) => v === m.status)?.[1].replace("No longer members", "Left")}</span>}</h3>
              <p className="contact-phone">{m.phone ?? "No phone number"}</p>
              <p className="facts">{m.team && <span><Icon of="people" />{m.team}</span>}<span><Icon of="cake" />{m.birthday}</span></p>
            </div>
            {m.phone && <Reach phone={m.phone} name={m.name} />}
          </li>
        ))}</ul>
      ) : <p className="muted">No members match. Try another name, team or filter.</p>}
    </div>
  );
}
