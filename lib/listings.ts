import type { Listing } from "./types";

export const KINDS: Record<Listing["kind"], { one: string; many: string; about: string }> = {
  item: { one: "Item for sale", many: "Items sold", about: "Things our members make and sell" },
  business: { one: "Business", many: "Businesses available", about: "Businesses our members run" },
  service: { one: "Service", many: "Services rendered", about: "Skills and help our members offer" },
};
/** A Ghanaian or foreign number the way WhatsApp wants it: 024 555 0100 becomes 233245550100. */
export const forWhatsApp = (phone: string) => phone.replace(/\D/g, "").replace(/^00/, "").replace(/^0/, "233");
