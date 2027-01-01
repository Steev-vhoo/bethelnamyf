"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { Icon, type IconName } from "./icon";

/**
 * A button that opens a form over the page: from the bottom on a phone, in the
 * middle on a computer. A link ending in ?add=name opens it as well. It stays
 * open while the form saves, then closes when the page has the answer.
 */
export function Sheet({ name, label, line, icon = "plus", children }: { name: string; label: string; line?: boolean; icon?: IconName; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null), saving = useRef(false);
  const asked = useSearchParams().get("add") === name;
  useEffect(() => { if (asked && !box.current?.open) box.current?.showModal(); }, [asked]);
  useEffect(() => {
    if (!saving.current) return;
    saving.current = false;
    box.current?.removeAttribute("data-saving");
    box.current?.close();
  }, [children]);
  const closed = () => {
    const url = new URL(location.href);
    if (url.searchParams.get("add") !== name) return;
    url.searchParams.delete("add");
    history.replaceState(null, "", url);
  };
  return (
    <>
      <button type="button" className={`btn ${line ? "btn-line" : ""}`} aria-haspopup="dialog" onClick={() => box.current?.showModal()}><Icon of={icon} />{label}</button>
      <dialog ref={box} className="sheet" aria-label={label} onClose={closed} onClick={(e) => { if (e.target === e.currentTarget) box.current?.close(); }}
        onSubmit={() => { saving.current = true; box.current?.setAttribute("data-saving", ""); }}>
        <div className="sheet-in">
          <button type="button" className="sheet-shut" aria-label="Close" onClick={() => box.current?.close()}><Icon of="close" /></button>
          {children}
        </div>
      </dialog>
    </>
  );
}
