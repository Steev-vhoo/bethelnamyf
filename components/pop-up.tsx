"use client";

import { useRef, type ReactNode } from "react";

/** A title that opens its details over the page. In a card, the whole card can be pressed. */
export function PopUp({ title, id, children }: { title: string; id: string; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  return (
    <>
      <h3><button type="button" className="show-open" aria-haspopup="dialog" onClick={() => box.current?.showModal()}>{title}</button></h3>
      {/* Escape closes it too. A press outside lands on the dialog itself, never on what is inside it. */}
      <dialog ref={box} className="event" aria-labelledby={id} onClick={(e) => { if (e.target === e.currentTarget) box.current?.close(); }}>
        <div className="event-in">
          <button type="button" className="event-shut" aria-label="Close" onClick={() => box.current?.close()}>✕</button>
          {children}
        </div>
      </dialog>
    </>
  );
}
