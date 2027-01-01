import { redirect } from "next/navigation";

// Only the short code travels in the address, so nobody can put their own
// words on the page by sharing a link.
export const MESSAGES: Record<string, string> = {
  saved: "Saved.",
  added: "Added.",
  salesin: "Sales recorded.",
  nosales: "Fill in how many were sold, or the money collected, such as 120.50.",
  listed: "Sent. An executive will check it before it goes on the shop page.",
  listingok: "Approved. It’s on the shop page now.",
  listingback: "Sent back with your note. It isn’t on the shop page.",
  deleted: "Deleted.",
  enough: "You have 10 listings, which is the most each member can add.",
  theirlimit: "That member already has 10 listings, which is the most each member can have.",
  ownlisting: "Another executive has to check your own listing.",
  banked: "The bank is in. Open each one to check it, then publish it.",
  removed: "Draft deleted.",
  imported: "The calendar is in. Check it below.",
  approved: "Approved. They can now use the member area.",
  declined: "Request declined.",
  voided: "Entry voided. It stays in the records, marked with your reason.",
  published: "Published. Everyone can see it now.",
  publishedall: "Published. Everyone can see them now. Those marked To confirm are still drafts.",
  photo: "That photo couldn’t be used. Choose a JPG or PNG picture.",
  consent: "Tick the box to say the people shown have agreed.",
  hidden: "Hidden from the public site.",
  sent: "Code sent. Check your spam folder too.",
  password: "Your password is changed.",
  denied: "You don’t have permission to do that.",
  check: "Some details weren’t right. Check them and try again.",
  duplicate: "That is already there.",
  gone: "That has already been dealt with, or no longer exists.",
  lastsuper: "There must always be at least one super admin. Appoint another first.",
  login: "That email and password don’t match an account.",
  code: "That code is wrong or has expired. Ask for a new one.",
  recent: "For your safety, confirm your email again before changing your password.",
  noemail: "We can’t send emails yet. Please speak to a Bethel MYF executive.",
  weak: "Choose a password with at least 8 characters.",
  slow: "Too many tries. Wait a few minutes and try again.",
  mail: "We couldn’t send the email. Wait a few minutes and try again. If it keeps happening, tell a Bethel MYF executive.",
  mailpass: "We couldn’t send the email, because our email account refused its password. Please tell a Bethel MYF executive.",
  stock: "Someone got there first, so there isn’t enough left. Your basket now shows what we have.",
  price: "A price has changed since you opened the shop. Check the new total and order again.",
  closed: "The shop is closed for now. Please try again later.",
  unpaid: "That phone number already has 5 unpaid orders. Collect or pay for those first.",
  momo: "Thank you. We’ll check the payment and mark your order as paid.",
  nosteps: "Add at least one reading or question before you publish.",
  noteam: "You’re not in a team yet. Ask an executive to add you to one.",
  started: "Members have already started, so who takes part can’t be changed now.",
  learned: "Write a sentence or two about what you learned, then submit the day.",
  ownlesson: "Another executive has to review your own lesson.",
  lessonok: "Lesson approved. The points now count.",
  lessonback: "Sent back with your note.",
  inuse: "Members have already done this one, so it can’t be removed. You can still change its words.",
  adult: "Membership accounts are for people aged 18 and over.",
  wrong: "Something went wrong and nothing was changed. Try again.",
};
export const GOOD = new Set(["salesin", "listed", "listingok", "listingback", "deleted", "lessonok", "lessonback", "saved", "added", "imported", "banked", "removed", "approved", "declined", "voided", "published", "publishedall", "momo", "hidden", "sent", "password"]);

export function finish(path: string, code: string): never {
  redirect(`${path}${path.includes("?") ? "&" : "?"}m=${code}`);
}

export type DbError = { code?: string; message: string } | null;
/** Ends a form: back to the page with a plain-language result. */
export function settle(path: string, error: DbError, ok = "saved"): never {
  if (!error) finish(path, ok);
  if (error.message.includes("at least one super admin")) finish(path, "lastsuper");
  const known: Record<string, string> = { "42501": "denied", "23514": "check", "22P02": "check", "22007": "check", "22008": "check", "23502": "check", "23505": "duplicate", P0002: "gone", "23503": "inuse", MYF01: "stock", MYF02: "price", MYF03: "closed", MYF04: "unpaid", MYF05: "noteam", MYF06: "started", MYF07: "learned", MYF08: "ownlesson", MYF09: "enough", MYF10: "ownlisting", MYF11: "theirlimit" };
  const code = known[error.code ?? ""] ?? "wrong";
  if (code === "wrong") console.error("Database error", error.code, error.message);
  // A database error is a fixed five-character code, safe to show and useful to report.
  finish(path, code === "wrong" && /^[0-9A-Z]{5}$/.test(error.code ?? "") ? `wrong&ref=${error.code}` : code);
}
