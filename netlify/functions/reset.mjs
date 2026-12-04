// "Forgot your password?" from the sign-in screen. Emails a one-time link that
// lets the account's owner choose a new password. The reply is the same whether
// or not the email belongs to an account, so this can't be used to find out who
// has a login. Requests are limited per email address and per network.
import { Resend } from "resend";
import { getStore } from "@netlify/blobs";
import { createHash } from "node:crypto";
import { json, env, adminClient } from "../lib/auth.mjs";

const site = () => (process.env.URL || "").replace(/\/$/, "");
const HOUR = 3600 * 1000;

// true if this key is still under its limit; records the attempt either way
async function allowed(store, key, max) {
  const now = Date.now();
  let seen = [];
  try { seen = ((await store.get(key, { type: "json" })) || []).filter((t) => now - t < HOUR); } catch {}
  if (seen.length >= max) return false;
  try { await store.setJSON(key, [...seen, now]); } catch {}
  return true;
}
const hash = (s) => createHash("sha256").update(s).digest("hex").slice(0, 32);

export default async (req, context) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (!env.url() || !env.secret()) return json({ error: "The portal isn't fully set up yet." }, 500);
  if (!process.env.RESEND_API_KEY || !process.env.MAIL_FROM || !site()) {
    return json({ error: "Password emails aren't set up yet. Ask a Best 3PL admin to reset your password." }, 503);
  }

  let body;
  try { body = await req.json(); } catch { return json({ error: "Bad request." }, 400); }
  const email = String(body.email || "").trim().toLowerCase().slice(0, 200);
  if (!/^\S+@\S+\.\S+$/.test(email)) return json({ error: "Enter the email you sign in with." }, 400);

  const same = json({ ok: true });   // identical reply from here on, whatever happens
  let store = null;
  try { store = getStore("reset-limits"); } catch {}
  if (store) {
    const ip = context?.ip || req.headers.get("x-nf-client-connection-ip") || "unknown";
    const okIp = await allowed(store, "ip-" + hash(ip), 10);
    const okEmail = await allowed(store, "em-" + hash(email), 3);
    if (!okIp || !okEmail) return same;
  }

  const admin = adminClient();
  const { data: who } = await admin.from("profiles").select("id, role").eq("email", email).maybeSingle();
  if (!who || who.role === "none") return same;

  const { data, error } = await admin.auth.admin.generateLink({ type: "recovery", email });
  const token = data?.properties?.hashed_token;
  if (error || !token) return same;

  const link = `${site()}/#/reset/${encodeURIComponent(token)}`;
  try {
    await new Resend(process.env.RESEND_API_KEY).emails.send({
      from: process.env.MAIL_FROM, to: [email],
      subject: "Reset your Best 3PL portal password",
      text: [
        "Someone asked to reset the password for your Best 3PL portal account.",
        "", "Choose a new password here:", link,
        "", "The link works once and expires in about an hour. If you didn't ask for this, you can ignore this email and your password stays the same.",
        "", "— Best 3PL",
      ].join("\n"),
    });
  } catch {}
  return same;
};
