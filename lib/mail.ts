import "server-only";
import nodemailer from "nodemailer";
import { siteUrl } from "./site-url";

const { SMTP_HOST, SMTP_PORT, EMAIL_FROM } = process.env;
const SMTP_USER = process.env.SMTP_USER?.trim();
// Google shows app passwords in groups of four. The spaces are not part of it.
const SMTP_PASS = SMTP_HOST ? process.env.SMTP_PASS : process.env.SMTP_PASS?.replace(/\s/g, "");
export const mailReady = Boolean(SMTP_HOST || (SMTP_USER && SMTP_PASS));

// Gmail unless told otherwise: then only SMTP_USER and SMTP_PASS are needed.
const port = Number(SMTP_PORT || 465);
const post = nodemailer.createTransport({
  host: SMTP_HOST || "smtp.gmail.com",
  port,
  secure: port === 465,
  auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS } : undefined,
  requireTLS: Boolean(SMTP_USER) && port !== 465,
  connectionTimeout: 10_000,
});

/** What went wrong with an email, as one of the messages people can see. */
export const mailProblem = (error: unknown) => ((error as { code?: string })?.code === "EAUTH" ? "mailpass" : "mail");

export async function sendCode(to: string, code: string) {
  await post.sendMail({
    from: EMAIL_FROM || `Bethel MYF <${SMTP_USER}>`,
    to,
    subject: `${code} is your Bethel MYF code`,
    text: `Your Bethel MYF code is ${code}\n\nEnter it on the page where you asked for it. It works for 15 minutes.\n\nIf you didn't ask for this, ignore this email. Never share the code: nobody from Bethel MYF will ask you for it.`,
    html: `<div style="font:16px/1.5 Arial,sans-serif;color:#1b1538;max-width:480px"><p style="font-size:20px;font-weight:bold;color:#251a69">Bethel MYF</p><p>Your code is</p><p style="font-size:34px;font-weight:bold;letter-spacing:6px;margin:0">${code}</p><p>Enter it on the page where you asked for it. It works for 15 minutes.</p><p style="color:#5b5675">If you didn’t ask for this, ignore this email. Never share the code: nobody from Bethel MYF will ask you for it.</p></div>`,
  });
}

const safe = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** For emails sent after the page has answered, so a slow or failed one never stops the work itself. */
export const quietly = async (what: string, work: () => Promise<unknown>) => {
  if (!mailReady) return;
  try { await work(); } catch (e) { console.error(`${what} not sent:`, (e as { code?: string }).code ?? (e as Error).name); }
};

/** A short message with one button. Everything in it may have been typed by somebody, so it is made safe here. */
export async function sendNote(to: string, m: { subject: string; lines: string[]; about: "lessons" | "shop listings"; button: [label: string, path: string] }) {
  const [label, path] = m.button, link = siteUrl + path;
  const stop = `To stop emails about ${m.about}, untick them under My profile in My area.`;
  await post.sendMail({
    from: EMAIL_FROM || `Bethel MYF <${SMTP_USER}>`,
    to,
    subject: m.subject,
    text: `${m.lines.join("\n\n")}\n\n${label}: ${link}\n\n${stop}`,
    html: `<div style="font:16px/1.5 Arial,sans-serif;color:#1b1538;max-width:480px"><p style="font-size:20px;font-weight:bold;color:#251a69">Bethel MYF</p>${m.lines.map((l) => `<p>${safe(l)}</p>`).join("")}<p><a href="${safe(link)}" style="display:inline-block;padding:12px 22px;border-radius:999px;background:#fdf500;color:#251a69;font-weight:bold;text-decoration:none">${safe(label)}</a></p><p style="font-size:13px;color:#5b5675">${stop}</p></div>`,
  });
}
