import "server-only";
import { withinLimit } from "./auth";
import { quietly, sendNote } from "./mail";
import { pool } from "./pool";

/** After a listing is sent in or checked: tells the executives it is waiting, or its owner how it went. */
export const tellAboutListing = (id: string) => quietly("Listing email", async () => {
  const { rows: [l] } = await pool.query<{ name: string; kind: string; status: string; note: string; paused: boolean; member_id: string; seller: string }>(
    `select l.name, l.kind, l.status, l.note, l.paused, l.member_id, m.first_name || ' ' || m.last_name as seller
     from public.listings l join public.members m on m.id = l.member_id where l.id = $1`, [id]);
  if (!l) return;
  if (l.status === "waiting") {
    // A few an hour at most: sign-in codes share the daily limit.
    if (!(await withinLimit("listing-alert", 6, 3600))) return;
    const { rows: to } = await pool.query<{ email: string; first_name: string }>(
      `select u.email, m.first_name from public.user_roles r join public.members m on m.user_id = r.user_id join public.auth_users u on u.id = r.user_id
       where r.role in ('executive', 'admin', 'super_admin') and m.status = 'active' and m.listing_emails and m.id <> $1`, [l.member_id]);
    const sent = await Promise.allSettled(to.map((p) => sendNote(p.email, {
      about: "shop listings",
      subject: `To check for the shop page: ${l.name}`,
      lines: [`Hello ${p.first_name},`, `${l.seller} sent in ${l.name} for the shop page. It won’t show until an executive has approved it.`],
      button: ["Check it", `/office/shop?part=${l.kind}`],
    })));
    const lost = sent.filter((s) => s.status === "rejected").length;
    if (lost) console.error(`Listing alert not sent to ${lost} of ${to.length}`);
    return;
  }
  const { rows: [p] } = await pool.query<{ email: string; first_name: string }>(
    `select u.email, m.first_name from public.members m join public.auth_users u on u.id = m.user_id where m.id = $1 and m.status in ('active', 'away') and m.listing_emails`, [l.member_id]);
  if (!p) return;
  const ok = l.status === "shown";
  await sendNote(p.email, {
    about: "shop listings",
    subject: ok ? `Approved for the shop page: ${l.name}` : `Please change your listing: ${l.name}`,
    lines: ok
      ? [`Hello ${p.first_name},`, `An executive approved ${l.name}. ${l.paused ? "You had taken it off, so it will show once you put it back." : "It’s on the shop page now, and buyers can contact you on the number it shows."}`]
      : [`Hello ${p.first_name},`, `An executive looked at ${l.name} and asks:`, `“${l.note}”`, "Make the change and send it again. It isn’t on the shop page for now."],
    button: ok ? ["See the shop page", "/shop"] : ["Change my listing", "/member/listings"],
  });
});
