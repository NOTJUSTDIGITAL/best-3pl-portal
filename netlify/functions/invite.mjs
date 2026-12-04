// Client sign-up links. The team creates a link in the portal; the client opens
// it and makes their own account here. Public sign-ups stay switched off in
// Supabase, so a valid, unused link is the only way to get a client login.
import { json, env, adminClient } from "../lib/auth.mjs";

const clean = (v, max) => String(v ?? "").trim().slice(0, max);

async function findInvite(admin, token) {
  if (!/^[a-f0-9]{40,80}$/.test(token)) return null;
  const { data } = await admin.from("client_invites")
    .select("id, client_id, used_at, expires_at").eq("token", token).maybeSingle();
  if (!data || data.used_at || new Date(data.expires_at) < new Date()) return null;
  return data;
}

export default async (req) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (!env.url() || !env.secret()) return json({ error: "The portal isn't fully set up yet." }, 500);

  let body;
  try { body = await req.json(); } catch { return json({ error: "Bad request." }, 400); }
  const token = clean(body.token, 100);
  const admin = adminClient();
  const gone = "This sign-up link isn't valid anymore. Ask Best 3PL for a new one.";

  const invite = await findInvite(admin, token);
  if (!invite) return json({ error: gone }, 404);

  if (body.action === "check") {
    let businessName = "";
    if (invite.client_id) {
      const { data } = await admin.from("clients").select("business_name").eq("id", invite.client_id).maybeSingle();
      businessName = data?.business_name || "";
    }
    return json({ ok: true, businessName });
  }

  if (body.action !== "accept") return json({ error: "Unknown action." }, 400);

  const full_name = clean(body.full_name, 200);
  const business_name = clean(body.business_name, 200);
  const phone = clean(body.phone, 60);
  const email = clean(body.email, 200).toLowerCase();
  const address = clean(body.address, 1000);
  const password = String(body.password || "");
  if (!full_name) return json({ error: "Add your name." }, 400);
  if (!business_name) return json({ error: "Add your business name." }, 400);
  if (!/^\S+@\S+\.\S+$/.test(email)) return json({ error: "That email address doesn't look right." }, 400);
  if (!address) return json({ error: "Add your business address for billing." }, 400);
  if (password.length < 8 || password.length > 200) return json({ error: "Use a password of at least 8 characters." }, 400);

  // Claim the link first, so it can't be used twice at the same moment.
  const { data: claimed } = await admin.from("client_invites")
    .update({ used_at: new Date().toISOString() })
    .eq("id", invite.id).is("used_at", null).select("id");
  if (!claimed?.length) return json({ error: gone }, 404);
  const release = () => admin.from("client_invites").update({ used_at: null }).eq("id", invite.id);

  const { data: made, error } = await admin.auth.admin.createUser({
    email, password, email_confirm: true, user_metadata: { full_name },
  });
  if (error || !made?.user) {
    await release();
    const taken = /already|registered|exists/i.test(error?.message || "");
    return json({ error: taken ? "There's already an account with that email. Try signing in instead." : "Couldn't create your account. Please try again." }, taken ? 409 : 502);
  }
  const userId = made.user.id;
  const undo = async () => { await admin.auth.admin.deleteUser(userId); await release(); };

  let clientId = invite.client_id;
  const company = { business_name, contact_name: full_name, phone, email, address };
  if (clientId) {
    const { error: e } = await admin.from("clients").update(company).eq("id", clientId);
    if (e) { await undo(); return json({ error: "Couldn't save your business details. Please try again." }, 502); }
  } else {
    const { data: c, error: e } = await admin.from("clients").insert(company).select("id").single();
    if (e || !c) { await undo(); return json({ error: "Couldn't save your business details. Please try again." }, 502); }
    clientId = c.id;
  }

  const { error: e2 } = await admin.from("profiles")
    .update({ role: "client", client_id: clientId, full_name, must_change_password: false })
    .eq("id", userId);
  if (e2) { await undo(); return json({ error: "Couldn't finish setting up your account. Please try again." }, 502); }

  await admin.from("client_invites").update({ used_by: userId, client_id: clientId }).eq("id", invite.id);
  return json({ ok: true });
};
