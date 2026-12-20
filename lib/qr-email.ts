import nodemailer from "nodemailer";
import QRCode from "qrcode";

// From the conference website's data. Change here if the date or place changes.
export const EVENT = {
  name: "Bay Area Biomedical Device Conference",
  short: "BABDC 2027",
  when: "March 30, 2027",
  where: "SJSU Student Union Ballroom",
};

const escapeHtml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// The words of the email. A pure function, so it can be tested without sending anything.
export function qrEmailContent(name: string, test: boolean) {
  const subject = `${test ? "[Test] " : ""}Your ${EVENT.short} check-in QR code`;
  const intro = `Here is your QR code for the ${EVENT.name} on ${EVENT.when} at the ${EVENT.where}.`;
  const how = "Show it at the registration desk when you arrive, on your phone or printed. It is made for you alone, so please do not share it.";
  const reply = "Questions? Just reply to this email.";
  const testLine = "This is a test. The QR code in this email does not belong to anyone.";

  const text = [test ? testLine : null, `Hi ${name},`, intro, how, reply, `${EVENT.name}`].filter(Boolean).join("\n\n");
  const html = `<!doctype html><html><body style="margin:0;padding:24px;background:#f5f9f6;font-family:Arial,Helvetica,sans-serif;color:#0f2a20;">
<div style="max-width:30rem;margin:0 auto;background:#fff;border:1px solid #dbe6e0;border-radius:8px;padding:24px;">
${test ? `<p style="margin:0 0 16px;padding:8px 12px;background:#fef3f2;border:1px solid #b42318;color:#b42318;border-radius:4px;">${testLine}</p>` : ""}
<p style="margin:0 0 4px;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#115c3a;">${escapeHtml(EVENT.short)}</p>
<h1 style="margin:0 0 16px;font-size:22px;">Your check-in QR code</h1>
<p>Hi ${escapeHtml(name)},</p>
<p>${escapeHtml(intro)}</p>
<p style="text-align:center;margin:24px 0;"><img src="cid:qr" alt="Your check-in QR code" width="240" height="240" style="display:inline-block;"></p>
<p>${escapeHtml(how)}</p>
<p style="color:#4a6258;">${escapeHtml(reply)}</p>
</div></body></html>`;
  return { subject, text, html };
}

function transport() {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST) return null;
  const port = Number(SMTP_PORT || 587);
  return nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure: port === 465,
    auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS } : undefined,
  });
}

export const emailIsSetUp = () => Boolean(process.env.SMTP_HOST);

// One email at a time, because Resend allows about two a second. The QR code holds the ID and nothing else.
export async function sendQrEmails(people: { id: string; name: string; email: string }[], test = false) {
  const mail = transport();
  if (!mail) throw new Error("Email is not set up");
  const from = process.env.MAIL_FROM || "checkin@example.test";
  const failed: string[] = [];
  let sent = 0;

  for (const [index, person] of people.entries()) {
    if (index > 0) await new Promise((resolve) => setTimeout(resolve, 600));
    try {
      const png = await QRCode.toBuffer(person.id, { width: 480, margin: 2, errorCorrectionLevel: "M" });
      const { subject, text, html } = qrEmailContent(person.name, test);
      await mail.sendMail({
        from,
        replyTo: from,
        to: person.email,
        subject,
        text,
        html,
        attachments: [{ filename: "check-in-qr.png", content: png, cid: "qr", contentType: "image/png" }],
      });
      sent++;
    } catch {
      failed.push(person.id);
    }
  }
  return { sent, failed };
}
