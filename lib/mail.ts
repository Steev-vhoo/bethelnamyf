import "server-only";
import nodemailer from "nodemailer";

const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, EMAIL_FROM } = process.env;
export const mailReady = Boolean(SMTP_HOST || SMTP_USER);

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

export async function sendCode(to: string, code: string) {
  await post.sendMail({
    from: EMAIL_FROM || `Bethel MYF <${SMTP_USER}>`,
    to,
    subject: `${code} is your Bethel MYF code`,
    text: `Your Bethel MYF code is ${code}\n\nEnter it on the page where you asked for it. It works for 15 minutes.\n\nIf you didn't ask for this, ignore this email. Never share the code: nobody from Bethel MYF will ask you for it.`,
    html: `<div style="font:16px/1.5 Arial,sans-serif;color:#1b1538;max-width:480px"><p style="font-size:20px;font-weight:bold;color:#251a69">Bethel MYF</p><p>Your code is</p><p style="font-size:34px;font-weight:bold;letter-spacing:6px;margin:0">${code}</p><p>Enter it on the page where you asked for it. It works for 15 minutes.</p><p style="color:#5b5675">If you didn’t ask for this, ignore this email. Never share the code: nobody from Bethel MYF will ask you for it.</p></div>`,
  });
}
