"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { signOut } from "@/app/actions";
import { Icon, type IconName } from "./icon";

export type Place = [href: string, label: string, icon: IconName];

function Panel({ label, icon, title, places, here, big, leave }: { label: string; icon: IconName; title: string; places: Place[]; here?: (href: string) => boolean; big?: boolean; leave?: boolean }) {
  const box = useRef<HTMLDialogElement>(null);
  const shut = () => box.current?.close();
  return (
    <>
      <button type="button" className={big ? "tabs-add" : undefined} aria-haspopup="dialog" aria-label={big ? title : undefined} data-here={here && places.some(([h]) => here(h)) ? "" : undefined} onClick={() => box.current?.showModal()}><Icon of={icon} /><span>{label}</span></button>
      <dialog ref={box} className="sheet" aria-label={title} onClick={(e) => { if (e.target === e.currentTarget) shut(); }}>
        <div className="sheet-in">
          <button type="button" className="sheet-shut" aria-label="Close" onClick={shut}><Icon of="close" /></button>
          <h2>{title}</h2>
          <div className="places">
            {places.map(([href, t, i]) => <Link key={href} href={href} aria-current={here?.(href) ? "page" : undefined} onClick={shut}><Icon of={i} /><span>{t}</span></Link>)}
          </div>
          {leave && <form action={signOut}><button className="btn btn-line"><Icon of="out" /> Sign out</button></form>}
        </div>
      </dialog>
    </>
  );
}

/** The bar along the bottom of a phone. quick is what the plus button offers, if there is one. out is for somebody signed out. */
export function Tabs({ places, quick, more, out }: { places: Place[]; quick?: Place[]; more: Place[]; out?: boolean }) {
  const path = usePathname();
  const here = (href: string) => path === href || (!["/", "/office", "/member", "/office/shop"].includes(href) && path.startsWith(`${href}/`));
  const tab = ([href, t, i]: Place) => <Link key={href} href={href} aria-current={here(href) ? "page" : undefined}><Icon of={i} /><span>{t}</span></Link>;
  return (
    <nav className="tabs" aria-label="Quick menu">
      {places.slice(0, 2).map(tab)}
      {quick && <Panel big label="Add" icon="plus" title="Add something" places={quick} />}
      {places.slice(2).map(tab)}
      <Panel label="More" icon="more" title="More" places={more} here={here} leave={!out} />
    </nav>
  );
}
