import { createClient } from "@supabase/supabase-js";
import nodemailer from "nodemailer";

// The only place the app uses the admin key. It runs on the server.
export async function notifyLeads(userId: string) {
  const { SUPABASE_SECRET_KEY, SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM, APP_URL } =
    process.env;
  if (!SUPABASE_SECRET_KEY || !SMTP_HOST || !APP_URL) return;

  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, SUPABASE_SECRET_KEY, {
    auth: { persistSession: false },
  });
  const { data, error } = await admin.rpc("claim_approval_notice", { target: userId });
  if (error) throw error;
  const rows = data as { recipient: string; waiting: string }[];
  if (rows.length === 0) return;

  const port = Number(SMTP_PORT || 587);
  const mail = nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure: port === 465,
    auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS } : undefined,
  });
  // One message each, so leads' addresses are not shared in the headers.
  for (const { recipient, waiting } of rows) {
    await mail.sendMail({
      from: MAIL_FROM || "checkin@example.test",
      to: recipient,
      subject: "Someone is waiting for approval",
      text: `${waiting} created a check-in account and is waiting for approval.\n\n${APP_URL}/accounts\n`,
    });
  }
}
