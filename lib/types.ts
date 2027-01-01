// The shape of the database rows the pages use. Keep in step with db/migrations.
// Dates arrive as text ("2026-12-22"), and money as whole pesewas.
export type Role = "member" | "executive" | "admin" | "super_admin";
export type Permission = "fellowship_finances" | "shop_manager" | "shop_finances";
export type Status = "waiting" | "active" | "away" | "declined";

export type Member = {
  id: string; user_id: string | null; first_name: string; last_name: string; phone: string | null;
  birth_day: number | null; birth_month: number | null; team: string | null; status: Status;
  adult_confirmed: boolean; feature_birthday: boolean; photo_consent: boolean; lesson_emails: boolean; listing_emails: boolean; joined_on: string | null; created_at: string;
};
export type Programme = {
  id: string; title: string; summary: string | null; details: string | null; kind: "programme" | "social" | "church"; held_on: string;
  starts_at: string | null; time_note: string | null; venue: string | null; published: boolean; picture_id: string | null; created_at: string;
};
/** The private side of a programme. Executives only. */
export type Plan = {
  programme_id: string; lead: string | null; goal: string | null; partner: string | null; nearby: string | null;
  church_support: boolean; to_confirm: boolean; notes: string | null;
};
export type Part = {
  id: string; programme_id: string; starts_at: string | null; title: string; member_id: string | null;
  reply: "asked" | "confirmed" | "declined"; created_at: string;
};
export type Entry = {
  id: string; entry_date: string; description: string; kind: "income" | "expense"; amount_pesewas: number;
  dues_member_id: string | null; dues_year: number | null; recorded_by: string; recorded_at: string;
  voided_at: string | null; voided_by: string | null; void_reason: string | null;
};
export type Society = {
  id: string; slug: string; name: string; circuit: string | null; about: string | null; meets: string | null; map_url: string | null;
  theme_year: number | null; theme: string | null; scripture: string | null; hymn: string | null; listed: boolean;
};
export type Officer = { id: string; name: string; post: string; picture_id: string | null; position: number };
/** A picture without its data, which only app/photo sends. */
export type Picture = { id: string; alt: string };
export type ProductOption = { id: string; label: string; stock: number };
export type Product = { id: string; name: string; about: string | null; price_pesewas: number; picture_id: string | null; position: number; listed: boolean; options: ProductOption[] };
/** Something a member sells, runs or does, for the shop page. */
export type Listing = {
  id: string; member_id: string; kind: "item" | "business" | "service"; name: string; about: string; price: string | null; place: string | null;
  phone: string; picture_id: string | null; status: "waiting" | "shown" | "back"; paused: boolean; version: number; note: string | null; created_at: string;
};
export type ShopSettings = { open: boolean; pickup_note: string; hold_days: number; momo_number: string | null; momo_name: string | null };
export type OrderStatus = "new" | "ready" | "collected" | "cancelled";
export type OrderItem = { name: string; label: string; price_pesewas: number; quantity: number };
/** What a buyer's private link shows. */
export type Receipt = {
  number: number; status: OrderStatus; pay_by: "pickup" | "momo"; total_pesewas: number; paid: boolean; momo_ref: string | null;
  created_at: string; hold_until: string; items: OrderItem[];
};
export type Order = Omit<Receipt, "paid" | "hold_until"> & { id: string; name: string; phone: string; paid_at: string | null };
export type Challenge = { id: string; title: string; summary: string | null; kind: "reading" | "quiz"; mode: "solo" | "team" | "either"; starts_on: string; ends_on: string | null; published: boolean };
export type Step = { id: string; challenge_id: string; position: number; title: string; choices: string[] };
/** An answer that was given, with the right one. */
export type Answered = { step_id: string; choice: number | null; correct: number | null };
export type SiteLink = { name: string; url: string };
export type Stats = { members: number; joined_this_year: number; programmes_this_year: number; last_attendance: number };
