// Sends the email copy of portal notifications. The notifications themselves
// are written by the database, so nothing a browser sends here decides who is
// told what: this only delivers rows that already exist and haven't been emailed.
import { Resend } from "resend";
import { json, env, adminClient, whoIsCalling } from "../lib/auth.mjs";

const site = () => (process.env.URL || "").replace(/\/$/, "");
const configured = () => !!(process.env.RESEND_API_KEY && process.env.MAIL_FROM);

export default async (req) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const caller = await whoIsCalling(req);
  if (caller.error) return caller.error;
  if (!["admin", "staff", "client"].includes(caller.role)) return json({ error: "Not allowed." }, 403);

  let body = {};
  try { body = await req.json(); } catch {}

  // Admins can send themselves a test, to see exactly why email isn't working.
  if (body.action === "test") {
    if (caller.role !== "admin") return json({ error: "Only an admin can send a test email." }, 403);
    if (!process.env.RESEND_API_KEY) return json({ error: "RESEND_API_KEY isn't set in Netlify." }, 500);
    if (!process.env.MAIL_FROM) return json({ error: "MAIL_FROM isn't set in Netlify." }, 500);
    try {
      const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
        from: process.env.MAIL_FROM, to: [caller.user.email],
        subject: "Best 3PL portal: test email",
        text: "Email is working. Notifications from the portal will arrive like this one.",
      });
      if (error) return json({ error: String(error.message || error) }, 502);
      return json({ ok: true, to: caller.user.email });
    } catch (e) { return json({ error: String(e?.message || e) }, 502); }
  }

  if (!configured() || !env.secret()) return json({ ok: true, sent: 0, configured: false });

  const admin = adminClient();
  const since = new Date(Date.now() - 48 * 3600 * 1000).toISOString();
  const { data: waiting } = await admin.from("notifications")
    .select("id").is("emailed_at", null).gte("created_at", since).order("created_at").limit(40);
  if (!waiting?.length) return json({ ok: true, sent: 0, configured: true });

  // Claim them, so two people acting at once don't send the same email twice.
  const { data: mine } = await admin.from("notifications")
    .update({ emailed_at: new Date().toISOString() })
    .in("id", waiting.map((n) => n.id)).is("emailed_at", null)
    .select("id, user_id, title, body, link");
  if (!mine?.length) return json({ ok: true, sent: 0, configured: true });

  const { data: people } = await admin.from("profiles")
    .select("id, email, role").in("id", [...new Set(mine.map((n) => n.user_id))]);
  const emailOf = Object.fromEntries((people || []).filter((p) => p.role !== "none" && p.email).map((p) => [p.id, p.email]));

  const resend = new Resend(process.env.RESEND_API_KEY);
  let sent = 0;
  const failed = [];
  for (const n of mine) {
    const to = emailOf[n.user_id];
    if (!to) continue;
    const text = [n.body, "", site() ? `Open in the portal: ${site()}/#${n.link || "/"}` : "", "", "— Best 3PL"].filter((l, i) => l !== "" || i === 1 || i === 3).join("\n");
    try {
      const { error } = await resend.emails.send({ from: process.env.MAIL_FROM, to: [to], subject: n.title.slice(0, 200), text });
      if (error) failed.push(n.id); else sent++;
    } catch { failed.push(n.id); }
  }
  if (failed.length) await admin.from("notifications").update({ emailed_at: null }).in("id", failed);
  return json({ ok: true, sent, configured: true });
};
