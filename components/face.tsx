import { forWhatsApp } from "@/lib/listings";
import { Icon } from "./icon";

/** A person's initials in a circle. The colour follows the name, so it stays the same everywhere. */
export const Face = ({ name }: { name: string }) => (
  <span className={`face face-${[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % 4}`} aria-hidden="true">{name.split(" ").filter(Boolean).map((w) => w[0]).filter((_, i, all) => i === 0 || i === all.length - 1).join("")}</span>
);

/** Two round buttons to reach somebody. */
export const Reach = ({ phone, name }: { phone: string; name: string }) => (
  <span className="reach">
    <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} aria-label={`Call ${name}`}><Icon of="phone" /></a>
    <a href={`https://wa.me/${forWhatsApp(phone)}`} target="_blank" rel="noopener" aria-label={`Message ${name} on WhatsApp`}><Icon of="chat" /></a>
  </span>
);
