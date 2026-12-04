import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Package, Truck, Recycle, Warehouse, ArrowLeftRight, Hammer, Plus, Search, CheckCircle2, Clock,
  Mail, Download, Trash2, Pencil, Building2, Phone, MapPin, User, LogOut, KeyRound, UserPlus, Upload,
  ShieldCheck, LayoutDashboard, ClipboardList, Receipt, Settings as SettingsIcon, FileText, ExternalLink,
  RotateCcw, Paperclip, Calendar, Users, DollarSign, Database, Sliders, Briefcase,
  Bell, Inbox, Link2, ThumbsUp, XCircle, MessageCircle, PackagePlus, PackageCheck, Globe,
} from "lucide-react";
import { CSS } from "./styles.js";
import { LOGO } from "./logo.js";
import {
  sb, initBackend, apiPost, fetchAll, importLegacy, clientToRow, jobToRow, jobFromRow, invoiceFromRow,
  newId, today, ymd, fmtDate, fmtShort, money, num, n0, fmtNum, PREP_LABEL, PREP_SHORT, SERVICE_NAMES,
  newTruck, freightTrucks, freightTotals, normalizeJob, blankJob, jobServices, jobUnits, jobPallets,
  clientLabel, buildEmail, mailtoLink, exportCSV, remember, recall, STATUS, isOpen, isRequest, flushEmails, applyTheme, fmtWhen, subscribeLive, addMessage,
} from "./data.js";
import { ServiceFields, ServiceDetail, Thread, NotificationsList, AppearancePicker, DeliveryModal, PasswordForm, deliveryLine } from "./shared.jsx";
import { ClientApp, SignUp } from "./client.jsx";
import { success, playIntro } from "./fx.js";
import {
  useRoute, go, Gate, PageHead, Empty, Field, NumField, Modal, StatusBadge, BillingBadge, ServiceChips,
  Stat, Seg, CopyBlock, BarChart, HBars,
} from "./ui.jsx";

/* ----------------------------------------------------------------------------
   BEST 3PL — Job & Billing Portal  (build 4: redesign + billing)
   Logins and data live in Supabase. Netlify settings (see README):
     SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY,
     RESEND_API_KEY, MAIL_FROM, BILLING_EMAIL (optional fallback)
---------------------------------------------------------------------------- */

(function addStyles() {
  if (document.getElementById("b3pl-css")) return;
  const s = document.createElement("style");
  s.id = "b3pl-css";
  s.textContent = CSS;
  document.head.appendChild(s);
  applyTheme();
})();

/* ========================================================================== */
export default function App() {
  const [phase, setPhase] = useState("boot"); // boot | nosetup | signedout | in
  const [me, setMe] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [loadErr, setLoadErr] = useState(false);
  const [clients, setClients] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [team, setTeam] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [settings, setSettings] = useState(null);
  const [billingReady, setBillingReady] = useState(true);
  const [deliveries, setDeliveries] = useState([]);
  const [messages, setMessages] = useState([]);
  const [invites, setInvites] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [portalReady, setPortalReady] = useState(true);
  const [saveErr, setSaveErr] = useState("");
  const route = useRoute();

  const isStaff = me?.role === "admin" || me?.role === "staff";
  const isAdmin = me?.role === "admin";
  const canWork = isStaff && !me?.must_change_password;

  const loadProfile = useCallback(async (user) => {
    const { data } = await sb.from("profiles").select("*").eq("id", user.id).maybeSingle();
    setMe(data || { id: user.id, email: user.email || "", full_name: "", role: "none", must_change_password: false });
    setPhase("in");
  }, []);

  useEffect(() => {
    let sub;
    (async () => {
      try { await initBackend(); } catch { setPhase("nosetup"); return; }
      const { data } = sb.auth.onAuthStateChange((event) => {
        if (event === "SIGNED_OUT") {
          setMe(null); setLoaded(false); setClients([]); setJobs([]); setTeam([]); setInvoices([]);
          setSaveErr(""); setPhase("signedout"); go("/");
        }
      });
      sub = data?.subscription;
      const { data: s } = await sb.auth.getSession();
      if (s?.session?.user) await loadProfile(s.session.user);
      else setPhase("signedout");
    })();
    return () => sub?.unsubscribe();
  }, [loadProfile]);

  const refresh = useCallback(async () => {
    try {
      const d = await fetchAll(isAdmin);
      setClients(d.clients); setJobs(d.jobs); setTeam(d.team); setInvoices(d.invoices);
      setSettings(d.settings); setBillingReady(d.billingReady);
      setDeliveries(d.deliveries); setMessages(d.messages); setInvites(d.invites); setNotifications(d.notifications); setPortalReady(d.portalReady);
      setLoaded(true); setLoadErr(false);
    } catch { setLoadErr(true); }
  }, [isAdmin]);

  useEffect(() => {
    if (!canWork) return;
    refresh(); flushEmails();
    const tick = () => { if (document.visibilityState === "visible") refresh(); };
    const timer = setInterval(tick, 60000);
    window.addEventListener("focus", tick);
    return () => { clearInterval(timer); window.removeEventListener("focus", tick); };
  }, [canWork, refresh]);

  /* live: messages appear as they're sent; a notification means something changed */
  useEffect(() => {
    if (!canWork || !me?.id) return;
    return subscribeLive(me.id, { onMessage: (m) => setMessages((prev) => addMessage(prev, m)), onNotification: refresh });
  }, [canWork, me?.id, refresh]);

  const signOut = () => sb.auth.signOut();
  const who = useCallback((id) => {
    const p = team.find((t) => t.id === id);
    return p ? (p.full_name || p.email) : "";
  }, [team]);

  const failed = (what, error) => {
    setSaveErr(`Couldn't ${what}${error?.message ? " — " + error.message : ""}. What's on screen has been reloaded from the database.`);
    refresh();
  };

  /* ---- saving: each change writes one record ---- */
  const upsertClient = async (c) => {
    const isNew = !clients.some((x) => x.id === c.id);
    setClients((prev) => (isNew ? [...prev, c] : prev.map((x) => (x.id === c.id ? c : x))));
    const row = clientToRow(c);
    const q = isNew ? sb.from("clients").insert(row) : sb.from("clients").update(row).eq("id", c.id);
    const { error } = await q.select("id").single();
    if (error) { failed("save that client", error); return false; }
    setSaveErr(""); return true;
  };
  const deleteClient = async (id) => {
    setClients((prev) => prev.filter((c) => c.id !== id));
    setJobs((prev) => prev.filter((j) => j.clientId !== id));
    const { data, error } = await sb.from("clients").delete().eq("id", id).select("id");
    if (error) failed("delete that client", error);
    else if (!data.length) failed("delete that client", { message: "only an admin can delete a client" });
    else setSaveErr("");
  };
  const upsertJob = async (j) => {
    const isNew = !jobs.some((x) => x.id === j.id);
    setJobs((prev) => (isNew ? [...prev, j] : prev.map((x) => (x.id === j.id ? j : x))));
    const row = jobToRow(j, portalReady);
    const q = isNew ? sb.from("jobs").insert(row) : sb.from("jobs").update(row).eq("id", j.id);
    const { data, error } = await q.select("*").single();
    if (error) { failed("save that job", error); return null; }
    const saved = jobFromRow(data);
    setJobs((prev) => prev.map((x) => (x.id === saved.id ? saved : x)));
    setSaveErr(""); flushEmails();
    return saved;
  };
  const deleteJob = async (id) => {
    setJobs((prev) => prev.filter((j) => j.id !== id));
    const { data, error } = await sb.from("jobs").delete().eq("id", id).select("id");
    if (error || !data.length) failed("delete that job", error); else setSaveErr("");
  };

  /* ---- billing (admins) ---- */
  const uploadInvoiceFile = async (clientId, invoiceId, file) => {
    const safe = file.name.replace(/[^A-Za-z0-9._-]+/g, "-").slice(-80) || "invoice.pdf";
    const path = `${clientId}/${invoiceId}/${Date.now()}-${safe}`;
    const { error } = await sb.storage.from("invoices").upload(path, file, { contentType: file.type || "application/pdf" });
    if (error) throw new Error("Couldn't upload the file — " + error.message);
    return { path, name: file.name };
  };

  /* Creates the invoice record (with its PDF, if attached) and marks the jobs invoiced. */
  const createInvoice = async ({ clientId, jobIds, number, date, amount, notes, file }) => {
    const id = newId();
    let up = null;
    try {
      if (file) up = await uploadInvoiceFile(clientId, id, file);
      const { data, error } = await sb.from("invoices").insert({
        id, client_id: clientId, invoice_number: number.trim(), invoice_date: date || null,
        amount: amount === "" || amount == null ? null : Number(amount), notes: notes || "",
        file_path: up?.path || null, file_name: up?.name || null,
      }).select("*").single();
      if (error) throw new Error("Couldn't save the invoice — " + error.message);
      const { data: marked, error: e2 } = await sb.from("jobs")
        .update({ billing_status: "invoiced", invoice_id: id }).in("id", jobIds).select("*");
      if (e2 || marked.length !== jobIds.length) {
        await sb.from("invoices").delete().eq("id", id);
        throw new Error("Couldn't mark the jobs as invoiced" + (e2 ? " — " + e2.message : "") + ". Nothing was changed.");
      }
      const inv = invoiceFromRow(data);
      setInvoices((prev) => [...prev, inv]);
      const byId = Object.fromEntries(marked.map((r) => [r.id, jobFromRow(r)]));
      setJobs((prev) => prev.map((j) => byId[j.id] || j));
      flushEmails();
      return { ok: true, invoice: inv };
    } catch (e) {
      if (up) await sb.storage.from("invoices").remove([up.path]);
      return { ok: false, error: e.message };
    }
  };
  const updateInvoice = async (inv, fields, file) => {
    let up = null;
    try {
      if (file) up = await uploadInvoiceFile(inv.clientId, inv.id, file);
      const patch = {
        invoice_number: fields.number.trim(), invoice_date: fields.date || null,
        amount: fields.amount === "" || fields.amount == null ? null : Number(fields.amount), notes: fields.notes || "",
        ...(up ? { file_path: up.path, file_name: up.name } : {}),
      };
      const { data, error } = await sb.from("invoices").update(patch).eq("id", inv.id).select("*").single();
      if (error) throw new Error("Couldn't save the invoice — " + error.message);
      if (up && inv.filePath) await sb.storage.from("invoices").remove([inv.filePath]);
      const saved = invoiceFromRow(data);
      setInvoices((prev) => prev.map((x) => (x.id === saved.id ? saved : x)));
      return { ok: true };
    } catch (e) {
      if (up) await sb.storage.from("invoices").remove([up.path]);
      return { ok: false, error: e.message };
    }
  };
  const deleteInvoice = async (inv) => {
    const { error } = await sb.from("invoices").delete().eq("id", inv.id);
    if (error) return { ok: false, error: "Couldn't delete the invoice — " + error.message };
    if (inv.filePath) await sb.storage.from("invoices").remove([inv.filePath]);
    await refresh();
    return { ok: true };
  };
  const openInvoiceFile = async (inv) => {
    const w = window.open("", "_blank");
    const { data, error } = await sb.storage.from("invoices").createSignedUrl(inv.filePath, 300);
    if (error || !data?.signedUrl) { w?.close(); setSaveErr("Couldn't open that file — " + (error?.message || "unknown error")); return; }
    if (w) w.location = data.signedUrl; else window.location.href = data.signedUrl;
  };
  const markReceived = async (d) => {
    const { error } = await sb.from("deliveries").update({ status: "received" }).eq("id", d.id);
    if (error) setSaveErr("Couldn't mark that delivery received — " + error.message);
    flushEmails(); await refresh();
  };
  const saveSettings = async (patch) => {
    const { data, error } = await sb.from("settings").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", 1).select("*").single();
    if (error) return { ok: false, error: error.message };
    setSettings(data);
    return { ok: true };
  };

  /* ---- gates ---- */
  if (phase === "boot") return <div style={{ minHeight: "100vh", background: "var(--paper)" }} />;
  if (phase === "nosetup") return (
    <Gate title="Almost there">
      <p>This portal isn't connected to its database yet. Add <b>SUPABASE_URL</b> and <b>SUPABASE_PUBLISHABLE_KEY</b> in Netlify (Site configuration → Environment variables), then redeploy.</p>
    </Gate>
  );
  if (route[0] === "reset" && route[1]) return <ResetFromLink token={route[1]} onSignedIn={loadProfile} />;
  if (phase === "signedout") return route[0] === "join" && route[1] ? <SignUp token={route[1]} onSignedIn={loadProfile} /> : <Login onSignedIn={loadProfile} />;
  if (me.must_change_password) return (
    <Gate title="Choose your password">
      <p>You signed in with a temporary password. Pick your own to continue.</p>
      <PasswordForm me={me} onDone={() => setMe({ ...me, must_change_password: false })} />
      <button onClick={signOut} className="link" style={{ marginTop: 14 }}><LogOut size={14} /> Sign out</button>
    </Gate>
  );
  if (me.role === "client") return <ClientApp me={me} setMe={setMe} signOut={signOut} />;
  if (!isStaff) return (
    <Gate title="Waiting for access">
      <p>You're signed in as <b>{me.email}</b>, but this account hasn't been given access yet. Ask a Best 3PL admin to turn it on.</p>
      <button onClick={signOut} className="btn ghost"><LogOut size={15} /> Sign out</button>
    </Gate>
  );

  const ctx = {
    me, isAdmin, clients, jobs, team, invoices, settings, billingReady, who, refresh,
    upsertClient, deleteClient, upsertJob, deleteJob, createInvoice, updateInvoice, deleteInvoice,
    openInvoiceFile, saveSettings, setMe, signOut, deliveries, messages, invites, notifications, portalReady, markReceived,
  };
  const toBill = jobs.filter((j) => j.status === "completed" && j.billingStatus !== "invoiced");
  let seen = recall("billing_seen");
  if (!seen) { seen = new Date().toISOString(); remember("billing_seen", seen); } // first visit: nothing counts as new yet
  const newToBill = toBill.filter((j) => j.updatedAt && j.updatedAt > seen).length;

  const [p0, p1, p2] = route;
  let page;
  if (!loaded) page = loadErr ? <Empty>Couldn't load your data. Check your connection, then reload the page.</Empty> : <div className="muted" style={{ padding: 40, textAlign: "center" }}>Loading…</div>;
  else if (!p0) page = <Dashboard ctx={ctx} toBill={toBill} newToBill={newToBill} />;
  else if (p0 === "jobs" && p1 === "new") page = <JobForm ctx={ctx} />;
  else if (p0 === "jobs" && p1 && p2 === "edit") page = <JobForm ctx={ctx} existing={jobs.find((j) => j.id === p1)} />;
  else if (p0 === "jobs" && p1) page = <JobDetail ctx={ctx} job={jobs.find((j) => j.id === p1)} />;
  else if (p0 === "jobs") page = <JobsPage ctx={ctx} />;
  else if (p0 === "clients" && p1) page = <ClientDetail ctx={ctx} client={clients.find((c) => c.id === p1)} />;
  else if (p0 === "clients") page = <ClientsPage ctx={ctx} />;
  else if (p0 === "billing" && isAdmin) page = <BillingPage ctx={ctx} tab={p1 || "ready"} toBill={toBill} />;
  else if (p0 === "requests") page = <RequestsPage ctx={ctx} tab={p1 || "jobs"} />;
  else if (p0 === "inbox") page = <div><PageHead title="Notifications" sub="These also go to your email." /><NotificationsList notifications={notifications} onChanged={refresh} /></div>;
  else if (p0 === "settings") page = <SettingsPage ctx={ctx} tab={p1 || "account"} />;
  else page = <Empty>That page isn't available. <a href="#/">Go to the dashboard</a></Empty>;

  return (
    <div className="shell">
      <Sidebar route={route} me={me} isAdmin={isAdmin} toBill={toBill.length} hasNew={newToBill > 0} onLogout={signOut}
        requests={jobs.filter(isRequest).length + deliveries.filter((d) => d.status === "expected").length} unread={notifications.filter((n) => !n.read_at).length} />
      <div className="main">
        {saveErr && <div className="banner err">{saveErr} <button onClick={() => setSaveErr("")} className="link red" style={{ marginLeft: 8, textDecoration: "underline" }}>Dismiss</button></div>}
        {loadErr && loaded && <div className="banner warn">Couldn't refresh from the database just now. You may be looking at older data — check your connection.</div>}
        <main className="page" key={(p0 || "") + (p1 || "")}>{page}</main>
      </div>
    </div>
  );
}

/* ---- sign in ------------------------------------------------------------- */
function Login({ onSignedIn }) {
  const [forgot, setForgot] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const goIn = async () => {
    if (busy || !email.trim() || !password) return;
    setBusy(true); setErr("");
    const { data, error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
    if (error || !data?.user) {
      setBusy(false);
      setErr(error?.status === 400 || /invalid/i.test(error?.message || "")
        ? "That email and password didn't match. Try again."
        : "Couldn't sign in" + (error?.message ? " — " + error.message : "") + ".");
      return;
    }
    playIntro();
    await onSignedIn(data.user);
  };
  const onKey = (e) => e.key === "Enter" && goIn();
  if (forgot) return <ForgotPassword startEmail={email} onBack={() => setForgot(false)} />;
  return (
    <Gate>
      <div className="muted" style={{ fontSize: 14, margin: "-14px 0 22px", textAlign: "center" }}>Job & billing portal</div>
      <div className="stack" style={{ gap: 12 }}>
        <Field label="Email"><input className="input" autoFocus type="email" autoComplete="username" value={email} onChange={(e) => { setEmail(e.target.value); setErr(""); }} onKeyDown={onKey} placeholder="you@company.com" /></Field>
        <Field label="Password"><input className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => { setPassword(e.target.value); setErr(""); }} onKeyDown={onKey} placeholder="Your password" /></Field>
      </div>
      {err && <div style={{ color: "var(--red)", fontSize: 13, marginTop: 10 }}>{err}</div>}
      <button onClick={goIn} disabled={busy} className="btn primary" style={{ width: "100%", justifyContent: "center", marginTop: 18 }}>{busy ? "Signing in…" : "Sign in"}</button>
      <div style={{ textAlign: "center", marginTop: 16 }}><button className="link" onClick={() => setForgot(true)}>Forgot your password?</button></div>
    </Gate>
  );
}

function ForgotPassword({ startEmail, onBack }) {
  const [email, setEmail] = useState(startEmail || "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [sent, setSent] = useState(false);
  const send = async () => {
    if (busy) return;
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) { setErr("Enter the email you sign in with."); return; }
    setBusy(true); setErr("");
    const r = await apiPost("/api/reset", { email: email.trim() });
    setBusy(false);
    if (!r.ok) { setErr(r.error || "Couldn't send the email. Try again in a minute."); return; }
    setSent(true);
  };
  if (sent) return (
    <Gate title="Check your email">
      <p>If there's an account for <b>{email.trim()}</b>, a link to choose a new password is on its way. It works once and expires in about an hour. Check your spam folder if you don't see it.</p>
      <button className="btn ghost" onClick={onBack}>Back to Sign In</button>
    </Gate>
  );
  return (
    <Gate title="Reset your password">
      <p>Enter the email you sign in with and we'll send you a link to choose a new password.</p>
      <Field label="Email"><input className="input" autoFocus type="email" autoComplete="username" value={email} onChange={(e) => { setEmail(e.target.value); setErr(""); }} onKeyDown={(e) => e.key === "Enter" && send()} placeholder="you@company.com" /></Field>
      {err && <div className="note red" style={{ marginTop: 12 }}>{err}</div>}
      <button className="btn primary" style={{ width: "100%", justifyContent: "center", marginTop: 18 }} disabled={busy} onClick={send}>{busy ? "Sending…" : "Email Me a Link"}</button>
      <div style={{ textAlign: "center", marginTop: 16 }}><button className="link" onClick={onBack}>Back to Sign In</button></div>
    </Gate>
  );
}

/* Opened from the emailed link. The link is only used up when the new password
   is submitted, so an email scanner that previews it doesn't spoil it. */
function ResetFromLink({ token, onSignedIn }) {
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [dead, setDead] = useState(false);
  const leave = () => { go("/"); window.location.reload(); };
  const save = async () => {
    if (busy) return;
    if (a.length < 8) { setErr("Use at least 8 characters."); return; }
    if (a !== b) { setErr("Those two passwords don't match."); return; }
    setBusy(true); setErr("");
    const { data, error } = await sb.auth.verifyOtp({ token_hash: decodeURIComponent(token), type: "recovery" });
    if (error || !data?.user) { setBusy(false); setDead(true); return; }
    const { error: e2 } = await sb.auth.updateUser({ password: a });
    if (e2) { setBusy(false); setErr("Couldn't set that password — " + e2.message); return; }
    await sb.from("profiles").update({ must_change_password: false }).eq("id", data.user.id);
    go("/"); success("Password changed", false);
    await onSignedIn(data.user);
  };
  if (dead) return (
    <Gate title="This link has expired">
      <p>Reset links work once and expire after about an hour. Ask for a new one from the sign-in screen.</p>
      <button className="btn primary" onClick={leave}>Go to Sign In</button>
    </Gate>
  );
  const onKey = (e) => e.key === "Enter" && save();
  return (
    <Gate title="Choose a new password">
      <div className="stack" style={{ gap: 12 }}>
        <Field label="New password"><input className="input" autoFocus type="password" autoComplete="new-password" value={a} onChange={(e) => { setA(e.target.value); setErr(""); }} onKeyDown={onKey} placeholder="At least 8 characters" /></Field>
        <Field label="New password again"><input className="input" type="password" autoComplete="new-password" value={b} onChange={(e) => { setB(e.target.value); setErr(""); }} onKeyDown={onKey} /></Field>
      </div>
      {err && <div className="note red" style={{ marginTop: 12 }}>{err}</div>}
      <button className="btn primary" style={{ width: "100%", justifyContent: "center", marginTop: 18 }} disabled={busy} onClick={save}>{busy ? "Saving…" : "Save Password and Sign In"}</button>
      <div style={{ textAlign: "center", marginTop: 16 }}><button className="link" onClick={leave}>Cancel</button></div>
    </Gate>
  );
}

/* ---- navigation: sidebar on wide screens, top bar + tab bar on phones -------- */
function Sidebar({ route, me, isAdmin, toBill, hasNew, onLogout, requests, unread }) {
  const cur = route[0] || "";
  const items = [
    ["", "#/", LayoutDashboard, "Dashboard", "Home", 0],
    ["jobs", "#/jobs", ClipboardList, "Jobs", "Jobs", 0],
    ["requests", "#/requests", Inbox, "Requests", "Requests", requests],
    ["clients", "#/clients", Building2, "Clients", "Clients", 0],
    ...(isAdmin ? [["billing", "#/billing", Receipt, "Billing", "Billing", toBill]] : []),
  ];
  const name = me.full_name || me.email;
  const initials = name.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
  const brand = (
    <a href="#/" className="brand">
      <img src={LOGO} alt="" />
      <div><b>Best 3PL</b><small>Jobs & billing</small></div>
    </a>
  );
  const link = (key, href, Icon, label, n, size = 18) => (
    <a key={key} href={href} className={cur === key ? "on" : ""} aria-current={cur === key ? "page" : undefined}>
      <Icon size={size} />{label}
      {n > 0 && <span className="count">{n}</span>}
      {key === "billing" && hasNew && <span className="dot" title="New since you last opened Billing" />}
    </a>
  );
  return (
    <>
      <aside className="side">
        {brand}
        <a href="#/jobs/new" className="btn primary side-new"><Plus size={16} /> New Job</a>
        <nav className="nav" aria-label="Main">
          {items.map(([key, href, Icon, label, , n]) => link(key, href, Icon, label, n))}
          <div style={{ height: 10 }} />
          {link("inbox", "#/inbox", Bell, "Notifications", unread)}
          {link("settings", "#/settings", SettingsIcon, "Settings", 0)}
        </nav>
        <div className="side-foot">
          <div className="avatar" aria-hidden="true">{initials}</div>
          <div className="side-user">{name}<span>{me.role === "admin" ? "Admin" : "Staff"}</span></div>
          <button onClick={onLogout} className="side-btn" title="Sign out" aria-label="Sign out"><LogOut size={16} /></button>
        </div>
      </aside>
      <header className="topbar">
        {brand}
        <a href="#/inbox" className="bell" aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}><Bell size={18} />{unread > 0 && <span className="count">{unread}</span>}</a>
        <a href="#/settings" className="bell" aria-label="Settings"><SettingsIcon size={18} /></a>
        <a href="#/jobs/new" className="plus" aria-label="New job"><Plus size={20} /></a>
      </header>
      <nav className="tabbar" aria-label="Main">
        {items.map(([key, href, Icon, , short, n]) => (
          <a key={key} href={href} className={cur === key ? "on" : ""} aria-current={cur === key ? "page" : undefined}>
            <Icon size={22} />{short}
            {n > 0 && <span className="count">{n}</span>}
          </a>
        ))}
      </nav>
    </>
  );
}

/* ---- dashboard ------------------------------------------------------------ */
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function lastWeeks(n) {
  const d = new Date(); d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // Monday of this week
  const out = [];
  for (let i = n - 1; i >= 0; i--) { const s = new Date(d); s.setDate(d.getDate() - 7 * i); out.push(s); }
  return out;
}
function lastMonths(n) {
  const d = new Date(); const out = [];
  for (let i = n - 1; i >= 0; i--) out.push(new Date(d.getFullYear(), d.getMonth() - i, 1));
  return out;
}
const daysAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return ymd(d); };

function Dashboard({ ctx, toBill, newToBill }) {
  const { jobs, clients, me, isAdmin } = ctx;
  const [vol, setVol] = useState("units");
  const open = jobs.filter(isOpen).sort((a, b) => (a.jobDate < b.jobDate ? 1 : -1));
  const month = today().slice(0, 7);
  const doneMonth = jobs.filter((j) => j.status === "completed" && (j.completedAt || "").slice(0, 7) === month);
  const since30 = daysAgo(30);
  const activeClients = new Set(jobs.filter((j) => j.jobDate >= since30).map((j) => j.clientId)).size;
  const cname = (id) => clientLabel(clients.find((c) => c.id === id));

  const weekly = useMemo(() => lastWeeks(12).map((s) => {
    const e = new Date(s); e.setDate(s.getDate() + 7);
    const a = ymd(s), b = ymd(e);
    return { label: `${s.getMonth() + 1}/${s.getDate()}`, full: `Week of ${fmtDate(a)}`, value: jobs.filter((j) => j.jobDate >= a && j.jobDate < b).length };
  }), [jobs]);
  const monthly = useMemo(() => lastMonths(6).map((m) => {
    const key = ymd(m).slice(0, 7);
    const js = jobs.filter((j) => (j.jobDate || "").slice(0, 7) === key);
    return {
      label: MONTHS[m.getMonth()], full: `${MONTHS[m.getMonth()]} ${m.getFullYear()}`,
      units: js.reduce((t, j) => t + jobUnits(j), 0), pallets: js.reduce((t, j) => t + jobPallets(j), 0),
    };
  }), [jobs]);
  const since90 = daysAgo(90);
  const mix = useMemo(() => {
    const js = jobs.filter((j) => j.jobDate >= since90);
    const c = (f) => js.filter(f).length;
    return [
      { label: "Prep · Amazon/Walmart", value: c((j) => j.prep.on && j.prep.type === "amazon_walmart") },
      { label: "Prep · Box labels only", value: c((j) => j.prep.on && j.prep.type === "box_labels_only") },
      { label: "Cross docking", value: c((j) => j.cross.on) },
      { label: "Sanitization", value: c((j) => j.sanit.on) },
      { label: "Storage", value: c((j) => j.storage.on) },
      { label: "Freight", value: c((j) => j.freight.on) },
      { label: "Labor", value: c((j) => j.labor.on) },
    ];
  }, [jobs, since90]);
  const recentDone = jobs.filter((j) => j.status === "completed").sort((a, b) => ((a.updatedAt || "") < (b.updatedAt || "") ? 1 : -1)).slice(0, 6);
  const hour = new Date().getHours();
  const hello = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const first = (me.full_name || "").split(" ")[0];

  return (
    <div className="stack" style={{ gap: 18 }}>
      <PageHead
        title={`${hello}${first ? ", " + first : ""}`}
        sub={new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
      />

      {!me.full_name && <NamePrompt ctx={ctx} />}

      {jobs.some(isRequest) && (
        <div className="card accent">
          <div className="card-h" style={{ marginBottom: 0 }}>
            <div>
              <h2 className="row" style={{ gap: 8 }}><Inbox size={17} /> {jobs.filter(isRequest).length} job request{jobs.filter(isRequest).length === 1 ? "" : "s"} waiting</h2>
              <div className="sub">Clients are waiting to hear back.</div>
            </div>
            <a href="#/requests" className="btn primary sm">Review Requests</a>
          </div>
        </div>
      )}

      {isAdmin && toBill.length > 0 && (
        <div className="card accent">
          <div className="card-h" style={{ marginBottom: 10 }}>
            <div>
              <h2 className="row" style={{ gap: 8 }}><Receipt size={17} /> {toBill.length} completed job{toBill.length === 1 ? "" : "s"} ready to bill {newToBill > 0 && <span className="new-pill">{newToBill} NEW</span>}</h2>
              <div className="sub">Bill them in QuickBooks, then mark them invoiced here.</div>
            </div>
            <a href="#/billing" className="btn primary sm">Open billing</a>
          </div>
          <div className="rows card flush">
            {[...toBill].sort((a, b) => ((a.updatedAt || "") < (b.updatedAt || "") ? 1 : -1)).slice(0, 4).map((j) => (
              <a key={j.id} href={`#/jobs/${j.id}`} className="rowlink">
                <div className="main-c">
                  <div className="t">{cname(j.clientId)}{j.reference && <span className="muted" style={{ fontWeight: 500 }}> · {j.reference}</span>}</div>
                  <div className="s">Completed {fmtDate(j.completedAt)}</div>
                </div>
                <div className="hide-sm"><ServiceChips job={j} /></div>
              </a>
            ))}
          </div>
        </div>
      )}

      <div className="grid g4">
        <Stat icon={<Clock size={15} />} label="In progress" value={open.length} detail="Open jobs right now" onClick={() => go("/jobs?status=in_progress")} />
        <Stat icon={<CheckCircle2 size={15} />} label="Completed this month" value={doneMonth.length} detail={new Date().toLocaleDateString("en-US", { month: "long" })} onClick={() => go("/jobs?status=completed")} />
        {isAdmin
          ? <Stat icon={<Receipt size={15} />} label="Ready to bill" value={toBill.length} detail={newToBill ? `${newToBill} new` : "Completed, not invoiced"} onClick={() => go("/billing")} />
          : <Stat icon={<ClipboardList size={15} />} label="Jobs this week" value={weekly[weekly.length - 1].value} detail="Logged since Monday" />}
        <Stat icon={<Building2 size={15} />} label="Active clients" value={activeClients} detail="Had a job in the last 30 days" onClick={() => go("/clients")} />
      </div>

      <div className="grid g2">
        <div className="card">
          <div className="card-h"><div><h2>Jobs logged per week</h2><div className="sub">Last 12 weeks, by job date</div></div></div>
          <BarChart data={weekly} unit="jobs" />
        </div>
        <div className="card">
          <div className="card-h">
            <div><h2>Volume by month</h2><div className="sub">{vol === "units" ? "Units prepped + sanitized" : "Pallets across prep, cross dock, storage, freight"}</div></div>
            <Seg value={vol} onChange={setVol} options={[["units", "Units"], ["pallets", "Pallets"]]} />
          </div>
          <BarChart data={monthly.map((m) => ({ label: m.label, full: m.full, value: m[vol] }))} unit={vol} />
        </div>
      </div>

      <div className="grid g-main">
        <div className="card flush">
          <div className="card-h" style={{ padding: "16px 18px 0" }}>
            <div><h2>In progress</h2><div className="sub">{open.length} open job{open.length === 1 ? "" : "s"}</div></div>
            <a href="#/jobs?status=in_progress" className="link">View all</a>
          </div>
          {open.length === 0 ? <div className="muted small" style={{ padding: "6px 18px 18px" }}>No open jobs. Start one with “New job.”</div> : (
            <div className="rows">
              {open.slice(0, 8).map((j) => (
                <a key={j.id} href={`#/jobs/${j.id}`} className="rowlink">
                  <div className="main-c">
                    <div className="t">{cname(j.clientId)}{j.reference && <span className="muted" style={{ fontWeight: 500 }}> · {j.reference}</span>}</div>
                    <div className="s" style={{ marginTop: 5 }}><ServiceChips job={j} /></div>
                  </div>
                  <div className="stack" style={{ gap: 4, alignItems: "flex-end" }}>{j.status !== "in_progress" && <StatusBadge status={j.status} />}<span className="small muted num" style={{ whiteSpace: "nowrap" }}>{fmtShort(j.jobDate)}</span></div>
                </a>
              ))}
            </div>
          )}
        </div>
        <div className="stack">
          <div className="card">
            <div className="card-h"><div><h2>Services</h2><div className="sub">Jobs per service, last 90 days</div></div></div>
            <HBars rows={mix} unit="jobs" />
          </div>
          <div className="card flush">
            <div className="card-h" style={{ padding: "16px 18px 0" }}><div><h2>Recently completed</h2></div></div>
            {recentDone.length === 0 ? <div className="muted small" style={{ padding: "6px 18px 18px" }}>Nothing completed yet.</div> : (
              <div className="rows">
                {recentDone.map((j) => (
                  <a key={j.id} href={`#/jobs/${j.id}`} className="rowlink" style={{ padding: "10px 18px" }}>
                    <div className="main-c">
                      <div className="t" style={{ fontSize: 13.5 }}>{cname(j.clientId)}</div>
                      <div className="s">{fmtDate(j.completedAt)}{ctx.who(j.completedBy) && ` · by ${ctx.who(j.completedBy)}`}</div>
                    </div>
                    {isAdmin && <BillingBadge job={j} />}
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function NamePrompt({ ctx }) {
  const { me, setMe } = ctx;
  const [name, setName] = useState("");
  const [err, setErr] = useState("");
  const save = async () => {
    const v = name.trim();
    if (!v) return;
    const { data, error } = await sb.from("profiles").update({ full_name: v }).eq("id", me.id).select("id");
    if (error || !data?.length) { setErr("Couldn't save" + (error?.message ? " — " + error.message : ".")); return; }
    setMe({ ...me, full_name: v }); ctx.refresh();
  };
  return (
    <div className="card accent">
      <div className="card-h" style={{ marginBottom: 10 }}><div><h2>Add your display name</h2><div className="sub">Right now you show up as {me.email}. Your name appears on jobs and in messages to customers.</div></div></div>
      <div className="row">
        <input className="input" style={{ maxWidth: 280 }} value={name} maxLength={80} onChange={(e) => { setName(e.target.value); setErr(""); }} onKeyDown={(e) => e.key === "Enter" && save()} placeholder="e.g. Dom" aria-label="Display name" />
        <button className="btn primary" disabled={!name.trim()} onClick={save}>Save Name</button>
      </div>
      {err && <div className="note red" style={{ marginTop: 10 }}>{err}</div>}
    </div>
  );
}

/* ---- jobs list ------------------------------------------------------------ */
function hashQuery() {
  const q = window.location.hash.split("?")[1] || "";
  return Object.fromEntries(new URLSearchParams(q));
}

function JobsPage({ ctx }) {
  const { jobs, clients, invoices, isAdmin } = ctx;
  const q0 = hashQuery();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState(q0.status || "all");
  const [svc, setSvc] = useState("");
  const [client, setClient] = useState(q0.client || "");
  const [limit, setLimit] = useState(150);
  const cmap = useMemo(() => Object.fromEntries(clients.map((c) => [c.id, c])), [clients]);
  const imap = useMemo(() => Object.fromEntries(invoices.map((i) => [i.id, i])), [invoices]);

  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    return jobs.filter((j) => {
      if (status === "in_progress" && !isOpen(j)) return false;
      if (status === "requested" && !isRequest(j)) return false;
      if (status === "completed" && j.status !== "completed") return false;
      if (status === "tobill" && !(j.status === "completed" && j.billingStatus !== "invoiced")) return false;
      if (status === "invoiced" && j.billingStatus !== "invoiced") return false;
      if (client && j.clientId !== client) return false;
      if (svc === "prep_aw" && !(j.prep.on && j.prep.type === "amazon_walmart")) return false;
      if (svc === "prep_box" && !(j.prep.on && j.prep.type === "box_labels_only")) return false;
      if (svc && !svc.startsWith("prep_") && !j[svc]?.on) return false;
      if (term) {
        const hay = [clientLabel(cmap[j.clientId]), cmap[j.clientId]?.name, j.reference, j.notes, j.cross.destination,
          ...freightTrucks(j.freight).map((t) => t.fba), imap[j.invoiceId]?.number].join(" ").toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    }).sort((a, b) => (a.jobDate === b.jobDate ? ((a.createdAt || "") < (b.createdAt || "") ? 1 : -1) : (a.jobDate < b.jobDate ? 1 : -1)));
  }, [jobs, q, status, svc, client, cmap, imap]);

  const statusOpts = [["all", "All"], ["requested", "Requests"], ["in_progress", "Open"], ["completed", "Completed"]];
  if (isAdmin) statusOpts.push(["tobill", "To bill"], ["invoiced", "Invoiced"]);

  return (
    <div>
      <PageHead title="Jobs" sub={`${fmtNum(list.length)} of ${fmtNum(jobs.length)} job${jobs.length === 1 ? "" : "s"}`}
        actions={<>
          <button onClick={() => exportCSV(list, clients, invoices)} className="btn ghost" disabled={!list.length}><Download size={15} /> Export these</button>
          <a href={client ? `#/jobs/new?client=${client}` : "#/jobs/new"} className="btn primary hide-sm"><Plus size={16} /> New job</a>
        </>} />
      <div className="toolbar">
        <div className="search"><Search size={16} /><input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search client, reference, FBA #, notes, invoice #" /></div>
        <Seg value={status} onChange={setStatus} options={statusOpts} />
      </div>
      <div className="toolbar">
        <select className="input" value={svc} onChange={(e) => setSvc(e.target.value)} aria-label="Service">
          <option value="">All services</option>
          <option value="prep_aw">Prep · Amazon/Walmart</option>
          <option value="prep_box">Prep · Box labels only</option>
          <option value="cross">Cross docking</option>
          <option value="sanit">Sanitization</option>
          <option value="storage">Storage</option>
          <option value="freight">Freight</option>
          <option value="labor">Labor</option>
        </select>
        <select className="input" value={client} onChange={(e) => setClient(e.target.value)} aria-label="Client">
          <option value="">All clients</option>
          {[...clients].sort((a, b) => clientLabel(a).localeCompare(clientLabel(b))).map((c) => <option key={c.id} value={c.id}>{clientLabel(c)}</option>)}
        </select>
        {(q || status !== "all" || svc || client) && <button className="link" onClick={() => { setQ(""); setStatus("all"); setSvc(""); setClient(""); }}>Clear filters</button>}
      </div>

      {list.length === 0 ? <Empty>{jobs.length ? "No jobs match these filters." : "No jobs yet. Log your first one with “New job.”"}</Empty> : (
        <div className="card flush">
          <div className="tbl-wrap">
            <table className="tbl cards">
              <thead><tr><th>Date</th><th>Client</th><th>Services</th><th>Status</th></tr></thead>
              <tbody>
                {list.slice(0, limit).map((j) => (
                  <tr key={j.id} className="click" onClick={() => go(`/jobs/${j.id}`)}>
                    <td className="num" style={{ whiteSpace: "nowrap" }}>{fmtDate(j.jobDate)}</td>
                    <td><a href={`#/jobs/${j.id}`} className="strong" style={{ color: "var(--ink)", textDecoration: "none" }}>{clientLabel(cmap[j.clientId])}</a>{j.reference && <div className="small muted">{j.reference}</div>}</td>
                    <td><ServiceChips job={j} /></td>
                    <td><div className="stack" style={{ gap: 5, alignItems: "flex-start" }}><StatusBadge status={j.status} />{isAdmin && <BillingBadge job={j} invoice={imap[j.invoiceId]} />}</div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {list.length > limit && <div style={{ padding: 14, textAlign: "center" }}><button className="btn ghost sm" onClick={() => setLimit(limit + 300)}>Show more ({fmtNum(list.length - limit)} left)</button></div>}
        </div>
      )}
    </div>
  );
}

/* ---- job detail ----------------------------------------------------------- */
function JobDetail({ ctx, job }) {
  const { clients, invoices, isAdmin, who, upsertJob, deleteJob, settings, openInvoiceFile, team, messages, deliveries, portalReady } = ctx;
  const [confirmDel, setConfirmDel] = useState(false);
  const [confirmReopen, setConfirmReopen] = useState(false);
  const [declining, setDeclining] = useState(false);
  const [billing, setBilling] = useState(false);
  const [addDelivery, setAddDelivery] = useState(false);
  const [email, setEmail] = useState("idle");
  const [note, setNote] = useState(job?.customerNote || "");
  const [noteSaved, setNoteSaved] = useState(false);
  useEffect(() => { setNote(job?.customerNote || ""); }, [job?.id, job?.customerNote]);
  if (!job) return <Empty>That job wasn't found. It may have been deleted. <a href="#/jobs">See all jobs</a></Empty>;
  const client = clients.find((c) => c.id === job.clientId);
  const cname = clientLabel(client);
  const invoice = invoices.find((i) => i.id === job.invoiceId);
  const billTo = settings?.billing_emails || "";
  const portalUsers = team.filter((p) => p.role === "client" && p.client_id === job.clientId);
  const jobDeliveries = deliveries.filter((d) => d.jobId === job.id);

  const sendEmail = async (target) => {
    setEmail("sending");
    const mail = buildEmail(target, cname);
    const r = await apiPost("/api/send-completion", { subject: mail.subject, body: mail.body });
    setEmail(r.ok ? "sent" : "failed");
  };
  const complete = async () => {
    const saved = await upsertJob({ ...job, status: "completed", completedAt: today() });
    if (saved) { success("Job complete"); sendEmail(saved); }
  };
  const setStatus = (status) => upsertJob({ ...job, status, completedAt: null });
  const reopen = async () => { setConfirmReopen(false); await setStatus("in_progress"); };
  const saveNote = async () => { const ok = await upsertJob({ ...job, customerNote: note.trim() }); if (ok) setNoteSaved(true); };

  const services = jobServices(job);
  const trail = [
    job.legacyId ? ["Brought over", "from the old portal"]
      : job.requestedBy ? [who(job.requestedBy) || "The client", `requested this job${job.createdAt ? " " + fmtDate(dateOf(job.createdAt)) : ""}`]
      : [who(job.createdBy) || "—", `logged this job${job.createdAt ? " " + fmtDate(dateOf(job.createdAt)) : ""}`],
    job.updatedBy && job.updatedBy !== job.createdBy && job.updatedAt && [who(job.updatedBy), `last updated ${fmtDate(dateOf(job.updatedAt))}`],
    job.status === "completed" && [who(job.completedBy) || "—", `completed it ${fmtDate(job.completedAt)}`],
  ].filter(Boolean);

  return (
    <div>
      <PageHead
        crumbs={[{ label: "Jobs", href: "#/jobs" }, { label: cname, href: client ? `#/clients/${client.id}` : null }]}
        title={<span className="row" style={{ gap: 12 }}>{client ? <a href={`#/clients/${client.id}`} style={{ color: "inherit", textDecoration: "none" }}>{cname}</a> : cname} <StatusBadge status={job.status} /></span>}
        sub={`${fmtDate(job.jobDate)}${job.reference ? " · " + job.reference : ""}`}
        actions={<>
          {isRequest(job) && <><button onClick={() => setStatus("accepted")} className="btn success"><ThumbsUp size={15} /> Accept</button><button onClick={() => setDeclining(true)} className="btn ghost"><XCircle size={15} /> Decline</button></>}
          {isOpen(job) && <button onClick={complete} className="btn success"><CheckCircle2 size={16} /> Mark Complete</button>}
          {(job.status === "completed" || job.status === "declined") && <button onClick={() => setConfirmReopen(true)} className="btn ghost"><RotateCcw size={14} /> Reopen</button>}
          <a href={`#/jobs/${job.id}/edit`} className="btn ghost"><Pencil size={14} /> Edit</a>
          <button onClick={() => setConfirmDel(true)} className="btn ghost" style={{ color: "var(--red)" }} aria-label="Delete job"><Trash2 size={14} /></button>
        </>}
      />

      {job.status === "completed" && email !== "idle" && (
        <div className={"note " + (email === "failed" ? "amber" : "green")} style={{ marginBottom: 14 }}>
          {email === "sending" && <>Letting billing know{billTo ? ` (${billTo})` : ""}…</>}
          {email === "sent" && <>Billing{billTo ? ` (${billTo})` : ""} was emailed. {isAdmin ? "It's also waiting in Billing." : "It's now in the billing queue."}</>}
          {email === "failed" && (() => { const m = buildEmail(job, cname); return <>The billing email didn't go through, but the job is in the billing queue. {billTo && <><a href={mailtoLink(billTo.split(",")[0].trim(), m.subject, m.body)} style={{ fontWeight: 700 }}>Send the email yourself</a> if you want to.</>}</>; })()}
        </div>
      )}

      <div className="grid g-main">
        <div className="stack">
          {(job.requestedBy || job.requestNote || job.neededBy) && (
            <div className={"card" + (isRequest(job) ? " accent" : "")}>
              <div className="card-h"><div><h2>{isRequest(job) ? "Job request from the client" : "Requested by the client"}</h2><div className="sub">{who(job.requestedBy) || "Client"}{job.neededBy && ` · needed by ${fmtDate(job.neededBy)}`}</div></div></div>
              {job.requestNote ? <div className="quote">{job.requestNote}</div> : <div className="small muted">No note was added.</div>}
              {isRequest(job) && <div className="small muted" style={{ marginTop: 10 }}>Accept to add it to open jobs, or decline with a note. The client is notified either way.</div>}
            </div>
          )}
          <div className="card">
            <div className="card-h"><div><h2>Services & billable detail</h2><div className="sub">{services.length ? services.length + " service" + (services.length === 1 ? "" : "s") + " on this job" : "No services tagged yet"}</div></div></div>
            {services.length === 0 && <div className="muted small">Nothing was ticked when this job was logged. <a href={`#/jobs/${job.id}/edit`}>Add services</a></div>}
            <ServiceDetail job={job} />
          </div>
          {job.notes && (
            <div className="card">
              <div className="card-h"><div><h2>Internal notes</h2><div className="sub">Team only. Customers never see this.</div></div></div>
              <div style={{ whiteSpace: "pre-wrap", fontSize: 14.5, lineHeight: 1.55 }}>{job.notes}</div>
            </div>
          )}
          {portalReady && (
            <div className="card">
              <div className="card-h"><div><h2>Conversation with the customer</h2><div className="sub">{portalUsers.length ? "The customer sees these messages on their order." : "This client has no portal login yet."}</div></div></div>
              {portalUsers.length ? <Thread messages={messages} clientId={job.clientId} jobId={job.id} meIsTeam clientName={cname} onSent={ctx.refresh} emptyText="No messages on this job yet." />
                : <a href={`#/clients/${job.clientId}`} className="link">Invite them from their client profile</a>}
            </div>
          )}
        </div>

        <div className="stack">
          {portalReady && isOpen(job) && (
            <div className="card">
              <div className="card-h"><h2>Status</h2></div>
              <Seg value={job.status} onChange={setStatus} options={[["accepted", "Accepted"], ["in_progress", "In Progress"], ["on_hold", "On Hold"]]} />
              <div className="small muted" style={{ marginTop: 8 }}>{portalUsers.length ? "The customer is notified when this changes." : "Completed and invoiced are set automatically."}</div>
            </div>
          )}
          {portalReady && (
            <div className="card">
              <div className="card-h"><div><h2>Note to customer</h2><div className="sub">Shown on their order. They're notified when it changes.</div></div></div>
              <textarea className="input" value={note} maxLength={2000} onChange={(e) => { setNote(e.target.value); setNoteSaved(false); }} placeholder={job.status === "on_hold" ? "Why it's on hold, and what happens next" : "An update the customer should see"} style={{ minHeight: 70 }} />
              <div className="row" style={{ marginTop: 10 }}>
                <button className="btn primary sm" disabled={note.trim() === (job.customerNote || "")} onClick={saveNote}>Save Note</button>
                {noteSaved && note.trim() === (job.customerNote || "") && <span className="small muted">Saved.</span>}
              </div>
            </div>
          )}
          {isAdmin && job.status === "completed" && (
            <div className="card">
              <div className="card-h"><h2>Billing</h2><BillingBadge job={job} invoice={invoice} /></div>
              {job.billingStatus === "invoiced" ? (
                <div className="stack" style={{ gap: 10 }}>
                  <div className="kv" style={{ gridTemplateColumns: "1fr" }}>
                    <div><span>Invoice #</span><b>{invoice?.number || "—"}</b></div>
                    <div><span>Invoice date</span><b>{invoice ? fmtDate(invoice.date) : "—"}</b></div>
                    <div><span>Amount</span><b>{invoice ? money(invoice.amount) : "—"}</b></div>
                  </div>
                  <div className="row">
                    {invoice?.filePath && <button className="btn ghost sm" onClick={() => openInvoiceFile(invoice)}><FileText size={14} /> Open PDF</button>}
                    <a className="btn ghost sm" href={`#/billing/invoices?open=${job.invoiceId}`}>View Invoice</a>
                  </div>
                </div>
              ) : ctx.billingReady ? (
                <div className="stack" style={{ gap: 10 }}>
                  <div className="small muted">Completed and waiting to be billed. Bill it in QuickBooks, then record the invoice here.</div>
                  <div><button className="btn primary" onClick={() => setBilling(true)}><Receipt size={15} /> Mark as Invoiced</button></div>
                </div>
              ) : <div className="small muted">Run the billing database update to start tracking invoices (Settings → Data).</div>}
            </div>
          )}
          {portalReady && (jobDeliveries.length > 0 || isOpen(job)) && (
            <div className="card">
              <div className="card-h"><h2>Deliveries</h2><button className="btn ghost sm" onClick={() => setAddDelivery(true)}><Plus size={14} /> Add</button></div>
              {jobDeliveries.length === 0 ? <div className="small muted">No inbound deliveries linked to this job.</div> : (
                <div className="stack" style={{ gap: 12 }}>{jobDeliveries.map((d) => <DeliveryItem key={d.id} d={d} ctx={ctx} />)}</div>
              )}
            </div>
          )}
          <div className="card">
            <div className="card-h"><h2>Activity</h2></div>
            <div className="trail">
              {trail.map(([a, b], i) => <div key={i}><User size={13} /><span><b>{a}</b> {b}</span></div>)}
            </div>
          </div>
          {client && (
            <div className="card">
              <div className="card-h"><h2>Client</h2><a href={`#/clients/${client.id}`} className="link">Profile</a></div>
              <div className="stack" style={{ gap: 8, fontSize: 14 }}>
                <div style={{ fontWeight: 600 }}>{cname}</div>
                {client.name && <div className="row muted" style={{ gap: 6 }}><User size={13} /> {client.name}</div>}
                {client.phone && <div className="row muted" style={{ gap: 6 }}><Phone size={13} /> {client.phone}</div>}
                {client.email && <div className="row muted" style={{ gap: 6 }}><Mail size={13} /> {client.email}</div>}
              </div>
            </div>
          )}
        </div>
      </div>

      {billing && <InvoiceModal ctx={ctx} clientId={job.clientId} jobIds={[job.id]} onClose={() => setBilling(false)} />}
      {addDelivery && <DeliveryModal clientId={job.clientId} jobs={ctx.jobs} clients={clients} defaultJobId={job.id} onClose={() => setAddDelivery(false)} onSaved={ctx.refresh} />}
      {declining && <DeclineModal job={job} onClose={() => setDeclining(false)} onDecline={async (text) => { await upsertJob({ ...job, status: "declined", customerNote: text, completedAt: null }); setDeclining(false); }} />}
      {confirmReopen && (
        <Modal onClose={() => setConfirmReopen(false)} title="Reopen this job?">
          <p className="muted" style={{ margin: 0, fontSize: 14 }}>It goes back to in progress{job.billingStatus === "invoiced" ? ". It stays linked to its invoice." : job.status === "completed" ? " and leaves the billing queue until it's completed again." : "."}</p>
          <div className="row" style={{ justifyContent: "flex-end" }}><button className="btn ghost" onClick={() => setConfirmReopen(false)}>Cancel</button><button className="btn primary" onClick={reopen}>Reopen</button></div>
        </Modal>
      )}
      {confirmDel && (
        <Modal onClose={() => setConfirmDel(false)} title="Delete this job?">
          <p className="muted" style={{ margin: 0, fontSize: 14 }}>This can't be undone.</p>
          <div className="row" style={{ justifyContent: "flex-end" }}>
            <button onClick={() => setConfirmDel(false)} className="btn ghost">Keep Job</button>
            <button onClick={() => { deleteJob(job.id); go("/jobs"); }} className="btn danger">Delete</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function DeclineModal({ job, onClose, onDecline }) {
  const [text, setText] = useState(job.customerNote || "");
  const [busy, setBusy] = useState(false);
  return (
    <Modal onClose={onClose} title="Decline this request?">
      <p className="muted" style={{ margin: 0, fontSize: 14 }}>The client is notified. Add a short note so they know why, or what to do instead.</p>
      <Field label="Note to customer"><textarea className="input" autoFocus value={text} maxLength={2000} onChange={(e) => setText(e.target.value)} placeholder="e.g. We can't take this before the 15th. Can we schedule it for the following week?" /></Field>
      <div className="row" style={{ justifyContent: "flex-end" }}>
        <button className="btn ghost" onClick={onClose}>Cancel</button>
        <button className="btn danger" disabled={busy} onClick={async () => { setBusy(true); await onDecline(text.trim()); }}>{busy ? "Declining…" : "Decline Request"}</button>
      </div>
    </Modal>
  );
}

function DeliveryItem({ d, ctx, showClient }) {
  const client = ctx.clients.find((c) => c.id === d.clientId);
  const job = d.jobId && ctx.jobs.find((j) => j.id === d.jobId);
  return (
    <div className="row" style={{ justifyContent: "space-between", flexWrap: "nowrap", alignItems: "flex-start" }}>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontWeight: 600 }}>
          {showClient && <><a href={`#/clients/${d.clientId}`} style={{ color: "inherit", textDecoration: "none" }}>{clientLabel(client)}</a> · </>}
          {d.status === "received" ? "Received" + (d.receivedAt ? " " + fmtShort(dateOf(d.receivedAt)) : "") : d.expectedDate ? "Expected " + fmtShort(d.expectedDate) : "Date not set"}
        </div>
        <div className="small muted">{deliveryLine(d)}</div>
        {d.notes && <div className="small muted">{d.notes}</div>}
        {showClient && job && <a className="link small" href={`#/jobs/${job.id}`}>For job {job.reference || fmtShort(job.jobDate)}</a>}
      </div>
      {d.status === "expected"
        ? <button className="btn ghost sm" onClick={() => ctx.markReceived(d)}><PackageCheck size={14} /> Received</button>
        : <span className={"badge " + (d.status === "received" ? "green" : "gray")}>{d.status === "received" ? "Received" : "Cancelled"}</span>}
    </div>
  );
}

/* ---- requests: job requests, deliveries, sign-up links ------------------------- */
function RequestsPage({ ctx, tab }) {
  const { jobs, clients, deliveries, invites, portalReady, upsertJob, team } = ctx;
  const [adding, setAdding] = useState(false);
  const [inviting, setInviting] = useState(false);
  const cmap = useMemo(() => Object.fromEntries(clients.map((c) => [c.id, c])), [clients]);
  if (!portalReady) return (
    <div><PageHead title="Requests" />
      <div className="note amber">The client portal needs one database update before it can be used. In Supabase, open SQL Editor, paste the contents of <b>supabase/update-client-portal.sql</b>, and click Run. Then reload this page.</div>
    </div>
  );
  const requests = jobs.filter(isRequest).sort((a, b) => ((a.createdAt || "") < (b.createdAt || "") ? -1 : 1));
  const expected = deliveries.filter((d) => d.status === "expected").sort((a, b) => ((a.expectedDate || "9") < (b.expectedDate || "9") ? -1 : 1));
  const received = deliveries.filter((d) => d.status === "received").sort((a, b) => ((a.receivedAt || "") < (b.receivedAt || "") ? 1 : -1)).slice(0, 20);
  const openInvites = invites.filter((i) => !i.used_at && new Date(i.expires_at) > new Date());
  const cur = ["jobs", "deliveries", "invites"].includes(tab) ? tab : "jobs";
  return (
    <div>
      <PageHead title="Requests" sub="Job requests and delivery alerts from clients, and their sign-up links."
        actions={cur === "deliveries" ? <button className="btn primary" onClick={() => setAdding(true)}><Plus size={16} /> Add Delivery</button>
          : cur === "invites" ? <button className="btn primary" onClick={() => setInviting(true)}><Link2 size={16} /> New Sign-Up Link</button> : null} />
      <div className="tabs">
        <a href="#/requests" className={cur === "jobs" ? "on" : ""}>Job requests <span className="count">{requests.length}</span></a>
        <a href="#/requests/deliveries" className={cur === "deliveries" ? "on" : ""}>Deliveries <span className="count">{expected.length}</span></a>
        <a href="#/requests/invites" className={cur === "invites" ? "on" : ""}>Sign-up links <span className="count">{openInvites.length}</span></a>
      </div>

      {cur === "jobs" && (requests.length === 0 ? <Empty>No job requests waiting. When a client asks for a job, it shows up here.</Empty> : (
        <div className="stack" style={{ gap: 12 }}>
          {requests.map((j) => (
            <div key={j.id} className="card">
              <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
                <div style={{ minWidth: 0 }}>
                  <a href={`#/jobs/${j.id}`} style={{ fontWeight: 600, fontSize: 16.5, color: "var(--ink)", textDecoration: "none" }}>{clientLabel(cmap[j.clientId])}{j.reference && <span className="muted" style={{ fontWeight: 400 }}> · {j.reference}</span>}</a>
                  <div className="small muted" style={{ marginTop: 2 }}>Requested {fmtWhen(j.createdAt)}{ctx.who(j.requestedBy) && ` by ${ctx.who(j.requestedBy)}`}{j.neededBy && ` · needed by ${fmtShort(j.neededBy)}`}</div>
                </div>
                <div className="row">
                  <a href={`#/jobs/${j.id}`} className="btn ghost sm">Review</a>
                  <button className="btn success sm" onClick={() => upsertJob({ ...j, status: "accepted" })}><ThumbsUp size={14} /> Accept</button>
                </div>
              </div>
              <div style={{ marginTop: 10 }}><ServiceChips job={j} empty="No services selected" /></div>
              {j.requestNote && <div className="quote" style={{ marginTop: 10 }}>{j.requestNote}</div>}
            </div>
          ))}
        </div>
      ))}

      {cur === "deliveries" && (
        <div className="stack">
          <div>
            <div className="section-t">On the way</div>
            {expected.length === 0 ? <Empty>No deliveries expected.</Empty> : <div className="card"><div className="stack" style={{ gap: 14 }}>{expected.map((d) => <DeliveryItem key={d.id} d={d} ctx={ctx} showClient />)}</div></div>}
          </div>
          {received.length > 0 && (
            <div>
              <div className="section-t">Recently received</div>
              <div className="card"><div className="stack" style={{ gap: 14 }}>{received.map((d) => <DeliveryItem key={d.id} d={d} ctx={ctx} showClient />)}</div></div>
            </div>
          )}
        </div>
      )}

      {cur === "invites" && (
        <div className="stack">
          <div className="note tint">A sign-up link lets one person create a client login. They enter their name, business details and a password, and from then on only see their own company's orders. Links work once and expire after 14 days.</div>
          {invites.length === 0 ? <Empty>No sign-up links yet.</Empty> : (
            <div className="card flush"><div className="tbl-wrap">
              <table className="tbl cards">
                <thead><tr><th>For</th><th>Created</th><th>Status</th><th></th></tr></thead>
                <tbody>
                  {[...invites].sort((a, b) => (a.created_at < b.created_at ? 1 : -1)).map((i) => {
                    const live = !i.used_at && new Date(i.expires_at) > new Date();
                    const usedBy = team.find((p) => p.id === i.used_by);
                    return (
                      <tr key={i.id}>
                        <td><div className="strong">{i.client_id ? clientLabel(cmap[i.client_id]) : "New client"}</div>{i.label && <div className="small muted">{i.label}</div>}</td>
                        <td className="small muted">{fmtWhen(i.created_at)}{ctx.who(i.created_by) && ` by ${ctx.who(i.created_by)}`}</td>
                        <td>{i.used_at ? <span className="badge green">Used{usedBy ? ` by ${usedBy.full_name || usedBy.email}` : ""}</span> : live ? <span className="badge amber">Waiting · expires {fmtShort(dateOf(i.expires_at))}</span> : <span className="badge gray">Expired</span>}</td>
                        <td className="r">{live && <InviteCopy token={i.token} />} <button className="link red" style={{ marginLeft: 10 }} onClick={async () => { await sb.from("client_invites").delete().eq("id", i.id); ctx.refresh(); }}>{live ? "Cancel" : "Remove"}</button></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div></div>
          )}
        </div>
      )}
      {adding && <DeliveryModal jobs={jobs} clients={[...clients].sort((a, b) => clientLabel(a).localeCompare(clientLabel(b)))} onClose={() => setAdding(false)} onSaved={ctx.refresh} />}
      {inviting && <InviteModal ctx={ctx} onClose={() => setInviting(false)} />}
    </div>
  );
}

const inviteLink = (token) => `${window.location.origin}/#/join/${token}`;
function InviteCopy({ token }) {
  const [done, setDone] = useState(false);
  return <button className="link" onClick={async () => { try { await navigator.clipboard.writeText(inviteLink(token)); setDone(true); } catch {} }}><Link2 size={14} /> {done ? "Copied" : "Copy link"}</button>;
}

function InviteModal({ ctx, clientId, onClose }) {
  const { clients } = ctx;
  const [cid, setCid] = useState(clientId || "");
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [token, setToken] = useState("");
  const create = async () => {
    if (busy) return;
    setBusy(true); setErr("");
    const { data, error } = await sb.from("client_invites").insert({ client_id: cid || null, label: label.trim() }).select("token").single();
    setBusy(false);
    if (error) { setErr("Couldn't create the link — " + error.message); return; }
    setToken(data.token); ctx.refresh();
  };
  if (token) return (
    <Modal onClose={onClose} title="Sign-up link ready">
      <p className="muted" style={{ margin: 0, fontSize: 14, lineHeight: 1.5 }}>Send this to the client. It works once and expires in 14 days. You'll be notified when they finish signing up.</p>
      <CopyBlock text={`You're invited to the Best 3PL client portal, where you can request jobs, send delivery alerts and follow your orders.\n\nCreate your account here:\n${inviteLink(token)}`} />
      <div className="row" style={{ justifyContent: "flex-end" }}><button className="btn primary" onClick={onClose}>Done</button></div>
    </Modal>
  );
  return (
    <Modal onClose={onClose} title="New sign-up link">
      <Field label="Who is it for?" hint={cid ? "They'll see this client's existing job history once they sign up." : "They'll enter their own business details, and a new client is created."}>
        <select className="input" value={cid} onChange={(e) => setCid(e.target.value)} disabled={!!clientId}>
          <option value="">A new client</option>
          {[...clients].sort((a, b) => clientLabel(a).localeCompare(clientLabel(b))).map((c) => <option key={c.id} value={c.id}>{clientLabel(c)}</option>)}
        </select>
      </Field>
      <Field label="Reminder for you (optional)"><input className="input" value={label} maxLength={200} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Sent to Maria by email" /></Field>
      {err && <div className="note red">{err}</div>}
      <div className="row" style={{ justifyContent: "flex-end" }}>
        <button className="btn ghost" onClick={onClose}>Cancel</button>
        <button className="btn primary" disabled={busy} onClick={create}>{busy ? "Creating…" : "Create Link"}</button>
      </div>
    </Modal>
  );
}

const dateOf = (ts) => (typeof ts === "string" ? ymd(new Date(ts)) : typeof ts === "number" ? ymd(new Date(ts)) : "");

/* ---- job form --------------------------------------------------------------- */
function JobForm({ ctx, existing }) {
  const { clients } = ctx;
  const q0 = hashQuery();
  const [j, setJ] = useState(() => existing ? normalizeJob(existing) : blankJob(q0.client || ""));
  const [busy, setBusy] = useState(false);
  const [addingClient, setAddingClient] = useState(false);
  if (existing === undefined && window.location.hash.includes("/edit")) return <Empty>That job wasn't found.</Empty>;
  const set = (k, v) => setJ({ ...j, [k]: v });
  const valid = !!j.clientId;
  const cancelTo = existing ? `/jobs/${j.id}` : "/jobs";
  const save = async () => {
    if (!valid || busy) return;
    setBusy(true);
    const saved = await ctx.upsertJob(j);
    setBusy(false);
    if (saved) { if (!existing) success("Job logged"); go(`/jobs/${j.id}`); }
  };
  const sorted = [...clients].sort((a, b) => clientLabel(a).localeCompare(clientLabel(b)));

  return (
    <div style={{ maxWidth: 820 }}>
      <PageHead crumbs={[{ label: "Jobs", href: "#/jobs" }, { label: existing ? "Edit" : "New" }]} title={existing ? "Edit job" : "New job"} sub="Tag every service that was done — billing works from what's entered here." />
      <div className="card">
        <div className="fields">
          <Field label="Client">
            <select className="input" value={j.clientId} onChange={(e) => e.target.value === "__new" ? setAddingClient(true) : set("clientId", e.target.value)}>
              <option value="">Select client…</option>
              {sorted.map((c) => <option key={c.id} value={c.id}>{clientLabel(c)}</option>)}
              <option value="__new">+ Add a new client…</option>
            </select>
          </Field>
          <Field label="Job date"><input className="input" type="date" value={j.jobDate} onChange={(e) => set("jobDate", e.target.value)} /></Field>
          <Field label="Reference (optional)"><input className="input" value={j.reference} onChange={(e) => set("reference", e.target.value)} placeholder="PO #, shipment name…" /></Field>
        </div>
      </div>

      <div className="section-t" style={{ marginTop: 22 }}>Services on this job</div>

      <ServiceFields j={j} setJ={setJ} />

      <div className="card" style={{ marginTop: 14 }}>
        <Field label="Internal notes / problems" hint="Only the team sees this. Customers never do."><textarea className="input" value={j.notes} onChange={(e) => set("notes", e.target.value)} placeholder="Anything billing or the team should know" /></Field>
      </div>

      <div className="savebar">
        {!valid && <span className="hide-sm" style={{ color: "var(--red)", fontSize: 13 }}>Pick a client first.</span>}
        <a href={"#" + cancelTo} className="btn ghost">Cancel</a>
        <button disabled={!valid || busy} onClick={save} className="btn primary">{busy ? "Saving…" : existing ? "Save changes" : "Save job"}</button>
      </div>
      {addingClient && <ClientModal onClose={() => setAddingClient(false)} onSave={async (c) => { const ok = await ctx.upsertClient(c); if (ok) { set("clientId", c.id); setAddingClient(false); } }} />}
    </div>
  );
}
/* ---- clients ---------------------------------------------------------------- */
function ClientsPage({ ctx }) {
  const { clients, jobs, isAdmin } = ctx;
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const stats = useMemo(() => {
    const m = {};
    for (const j of jobs) {
      const s = (m[j.clientId] ||= { total: 0, open: 0, toBill: 0, last: "" });
      s.total++; if (isOpen(j)) s.open++;
      if (j.status === "completed" && j.billingStatus !== "invoiced") s.toBill++;
      if ((j.jobDate || "") > s.last) s.last = j.jobDate;
    }
    return m;
  }, [jobs]);
  const list = clients
    .filter((c) => `${c.name} ${c.businessName} ${c.email} ${c.phone}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => clientLabel(a).localeCompare(clientLabel(b)));

  return (
    <div>
      <PageHead title="Clients" sub={`${clients.length} client${clients.length === 1 ? "" : "s"}`} actions={<>{ctx.portalReady && <a href="#/requests/invites" className="btn ghost"><Link2 size={15} /> Sign-Up Links</a>}<button onClick={() => setAdding(true)} className="btn primary"><Plus size={16} /> Add Client</button></>} />
      <div className="toolbar"><div className="search"><Search size={16} /><input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, contact, email, phone" /></div></div>
      {clients.length === 0 ? <Empty>No clients yet. Add your first client to start logging jobs.</Empty> : list.length === 0 ? <Empty>No clients match that search.</Empty> : (
        <div className="card flush"><div className="tbl-wrap">
          <table className="tbl cards">
            <thead><tr><th>Client</th><th>Contact</th><th className="r">Jobs</th><th className="r">Open</th>{isAdmin && <th className="r">To bill</th>}<th>Last job</th></tr></thead>
            <tbody>
              {list.map((c) => {
                const s = stats[c.id] || { total: 0, open: 0, toBill: 0, last: "" };
                return (
                  <tr key={c.id} className="click" onClick={() => go(`/clients/${c.id}`)}>
                    <td><a href={`#/clients/${c.id}`} className="strong" style={{ color: "var(--ink)", textDecoration: "none" }}>{clientLabel(c)}</a></td>
                    <td className="muted">{c.name || "—"}{c.phone && <div className="small">{c.phone}</div>}</td>
                    <td className="r num" data-l="Jobs">{s.total}</td>
                    <td className="r num" data-l="Open">{s.open || "—"}</td>
                    {isAdmin && <td className="r num" data-l="To bill">{s.toBill ? <span className="badge brown">{s.toBill}</span> : "—"}</td>}
                    <td className="num muted" data-l="Last job" style={{ whiteSpace: "nowrap" }}>{s.last ? fmtDate(s.last) : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div></div>
      )}
      {adding && <ClientModal onClose={() => setAdding(false)} onSave={async (c) => { const ok = await ctx.upsertClient(c); if (ok) { setAdding(false); go(`/clients/${c.id}`); } }} />}
    </div>
  );
}

function ClientModal({ existing, onClose, onSave }) {
  const [c, setC] = useState(existing || { id: newId(), name: "", businessName: "", address: "", phone: "", email: "" });
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setC({ ...c, [k]: v });
  const valid = (c.businessName || c.name).trim().length > 0;
  return (
    <Modal onClose={onClose} title={existing ? "Edit client" : "Add client"}>
      <Field label="Business name"><input className="input" autoFocus value={c.businessName} onChange={(e) => set("businessName", e.target.value)} placeholder="e.g. Acme Wholesale LLC" /></Field>
      <Field label="Contact name"><input className="input" value={c.name} onChange={(e) => set("name", e.target.value)} placeholder="Person you deal with" /></Field>
      <div className="fields">
        <Field label="Phone"><input className="input" value={c.phone} onChange={(e) => set("phone", e.target.value)} placeholder="(555) 555-5555" /></Field>
        <Field label="Email"><input className="input" value={c.email} onChange={(e) => set("email", e.target.value)} placeholder="name@company.com" /></Field>
      </div>
      <Field label="Address"><textarea className="input" value={c.address} onChange={(e) => set("address", e.target.value)} placeholder="Street, city, state, ZIP" style={{ minHeight: 60 }} /></Field>
      <div className="row" style={{ justifyContent: "flex-end" }}>
        <button onClick={onClose} className="btn ghost">Cancel</button>
        <button disabled={!valid || busy} onClick={async () => { setBusy(true); await onSave(c); setBusy(false); }} className="btn primary">{busy ? "Saving…" : "Save client"}</button>
      </div>
    </Modal>
  );
}

function ClientDetail({ ctx, client }) {
  const { jobs, invoices, isAdmin, openInvoiceFile } = ctx;
  const [editing, setEditing] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [tab, setTab] = useState("jobs");
  const [filter, setFilter] = useState("all");
  const [billSel, setBillSel] = useState(null);
  const [inviting, setInviting] = useState(false);
  if (!client) return <Empty>That client wasn't found. <a href="#/clients">See all clients</a></Empty>;
  const portalUsers = ctx.team.filter((p) => p.role === "client" && p.client_id === client.id);
  const pendingInvites = ctx.invites.filter((i) => i.client_id === client.id && !i.used_at && new Date(i.expires_at) > new Date()).length;
  const mine = jobs.filter((j) => j.clientId === client.id).sort((a, b) => (a.jobDate < b.jobDate ? 1 : -1));
  const open = mine.filter(isOpen);
  const toBill = mine.filter((j) => j.status === "completed" && j.billingStatus !== "invoiced");
  const myInv = invoices.filter((i) => i.clientId === client.id).sort((a, b) => ((a.date || "") < (b.date || "") ? 1 : -1));
  const imap = Object.fromEntries(myInv.map((i) => [i.id, i]));
  const billedTotal = myInv.reduce((t, i) => t + (Number(i.amount) || 0), 0);
  const shown = mine.filter((j) => filter === "all" || (filter === "tobill" ? (j.status === "completed" && j.billingStatus !== "invoiced") : filter === "in_progress" ? isOpen(j) : j.status === filter));
  const monthly = lastMonths(6).map((m) => {
    const key = ymd(m).slice(0, 7);
    return { label: MONTHS[m.getMonth()], full: `${MONTHS[m.getMonth()]} ${m.getFullYear()}`, value: mine.filter((j) => (j.jobDate || "").slice(0, 7) === key).length };
  });
  const filterOpts = [["all", "All"], ["in_progress", "Open"], ["completed", "Completed"]];
  if (isAdmin) filterOpts.push(["tobill", "To bill"]);

  return (
    <div>
      <PageHead
        crumbs={[{ label: "Clients", href: "#/clients" }, { label: clientLabel(client) }]}
        title={clientLabel(client)}
        sub={client.businessName && client.name ? `Contact: ${client.name}` : null}
        actions={<>
          <button onClick={() => setEditing(true)} className="btn ghost"><Pencil size={14} /> Edit</button>
          <a href={`#/jobs/new?client=${client.id}`} className="btn primary"><Plus size={16} /> New job</a>
        </>}
      />
      <div className="grid g4" style={{ marginBottom: 14 }}>
        <Stat icon={<ClipboardList size={15} />} label="Total jobs" value={mine.length} detail={mine[0] ? `Last on ${fmtDate(mine[0].jobDate)}` : "No jobs yet"} />
        <Stat icon={<Clock size={15} />} label="In progress" value={open.length} />
        {isAdmin ? <Stat icon={<Receipt size={15} />} label="Ready to bill" value={toBill.length} onClick={toBill.length ? () => setBillSel(toBill.map((j) => j.id)) : undefined} detail={toBill.length ? "Click to mark invoiced" : "All caught up"} />
          : <Stat icon={<CheckCircle2 size={15} />} label="Completed" value={mine.length - open.length} />}
        {isAdmin ? <Stat icon={<DollarSign size={15} />} label="Invoiced to date" value={money(billedTotal)} detail={`${myInv.length} invoice${myInv.length === 1 ? "" : "s"}`} />
          : <Stat icon={<Calendar size={15} />} label="Client since" value={client.createdAt ? new Date(client.createdAt).getFullYear() : "—"} />}
      </div>
      <div className="grid g-main" style={{ marginBottom: 18 }}>
        <div className="card">
          <div className="card-h"><div><h2>Jobs per month</h2><div className="sub">Last 6 months</div></div></div>
          <BarChart data={monthly} unit="jobs" height={170} />
        </div>
        <div className="card">
          <div className="card-h"><h2>Contact</h2></div>
          <div className="stack" style={{ gap: 12 }}>
            <Info icon={<User size={13} />} label="Contact" value={client.name} />
            <Info icon={<Phone size={13} />} label="Phone" value={client.phone} />
            <Info icon={<Mail size={13} />} label="Email" value={client.email} />
            <Info icon={<MapPin size={13} />} label="Address" value={client.address} />
          </div>
          {isAdmin && <button onClick={() => setConfirmDel(true)} className="link red" style={{ marginTop: 16 }}><Trash2 size={13} /> Delete client</button>}
        </div>
      </div>
      {ctx.portalReady && (
        <div className="card" style={{ marginBottom: 18 }}>
          <div className="card-h"><div><h2 className="row" style={{ gap: 8 }}><Globe size={17} /> Client portal access</h2><div className="sub">{portalUsers.length ? "People at this company who can sign in" : "Nobody at this company can sign in yet"}</div></div>
            <button className="btn ghost sm" onClick={() => setInviting(true)}><Link2 size={14} /> Sign-Up Link</button></div>
          {portalUsers.length > 0 && (
            <div className="stack" style={{ gap: 10 }}>
              {portalUsers.map((p) => (
                <div key={p.id} className="row" style={{ justifyContent: "space-between" }}>
                  <div><div style={{ fontWeight: 600 }}>{p.full_name || p.email}</div><div className="small muted">{p.email}</div></div>
                  {isAdmin && <button className="link red" onClick={async () => { await sb.from("profiles").update({ role: "none" }).eq("id", p.id); ctx.refresh(); }}>Remove access</button>}
                </div>
              ))}
            </div>
          )}
          {pendingInvites > 0 && <div className="small muted" style={{ marginTop: 10 }}>{pendingInvites} sign-up link{pendingInvites === 1 ? "" : "s"} waiting to be used. <a href="#/requests/invites">Manage links</a></div>}
        </div>
      )}

      <div className="tabs">
        <a href={null} className={tab === "jobs" ? "on" : ""} onClick={() => setTab("jobs")} style={{ cursor: "pointer" }}>Job history <span className="count">{mine.length}</span></a>
        {isAdmin && <a href={null} className={tab === "invoices" ? "on" : ""} onClick={() => setTab("invoices")} style={{ cursor: "pointer" }}>Invoices <span className="count">{myInv.length}</span></a>}
        {ctx.portalReady && portalUsers.length > 0 && <a href={null} className={tab === "messages" ? "on" : ""} onClick={() => setTab("messages")} style={{ cursor: "pointer" }}>Messages <span className="count">{ctx.messages.filter((m) => m.clientId === client.id).length}</span></a>}
      </div>
      {tab === "messages" && <div className="card" style={{ maxWidth: 720 }}><Thread messages={ctx.messages} clientId={client.id} meIsTeam clientName={clientLabel(client)} onSent={ctx.refresh} emptyText="No messages with this client yet." /></div>}

      {tab === "jobs" && (
        <>
          <div className="toolbar"><Seg value={filter} onChange={setFilter} options={filterOpts} /></div>
          {shown.length === 0 ? <Empty>{mine.length ? "No jobs match this filter." : "No jobs logged for this client yet."}</Empty> : (
            <div className="card flush"><div className="tbl-wrap">
              <table className="tbl cards">
                <thead><tr><th>Date</th><th>Reference</th><th>Services</th><th>Status</th><th>Logged by</th></tr></thead>
                <tbody>
                  {shown.map((j) => (
                    <tr key={j.id} className="click" onClick={() => go(`/jobs/${j.id}`)}>
                      <td className="num" style={{ whiteSpace: "nowrap" }}><a href={`#/jobs/${j.id}`} className="strong" style={{ color: "var(--ink)", textDecoration: "none" }}>{fmtDate(j.jobDate)}</a></td>
                      <td>{j.reference || <span className="muted">—</span>}</td>
                      <td><ServiceChips job={j} /></td>
                      <td><div className="stack" style={{ gap: 5, alignItems: "flex-start" }}><StatusBadge status={j.status} />{isAdmin && <BillingBadge job={j} invoice={imap[j.invoiceId]} />}</div></td>
                      <td className="small muted" data-l="Logged by">{j.legacyId ? "Old portal" : ctx.who(j.createdBy) || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div></div>
          )}
        </>
      )}
      {tab === "invoices" && isAdmin && (
        myInv.length === 0 ? <Empty>No invoices recorded for this client yet.</Empty> : (
          <div className="card flush"><div className="tbl-wrap">
            <table className="tbl cards">
              <thead><tr><th>Invoice #</th><th>Date</th><th className="r">Jobs</th><th className="r">Amount</th><th>File</th></tr></thead>
              <tbody>
                {myInv.map((i) => (
                  <tr key={i.id} className="click" onClick={() => go(`/billing/invoices?open=${i.id}`)}>
                    <td className="strong">{i.number || "—"}</td>
                    <td className="num">{fmtDate(i.date)}</td>
                    <td className="r num" data-l="Jobs">{jobs.filter((j) => j.invoiceId === i.id).length}</td>
                    <td className="r num" data-l="Amount">{money(i.amount)}</td>
                    <td onClick={(e) => e.stopPropagation()}>{i.filePath ? <button className="link" onClick={() => openInvoiceFile(i)}><FileText size={14} /> PDF</button> : <span className="muted small">None</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div></div>
        )
      )}

      {editing && <ClientModal existing={client} onClose={() => setEditing(false)} onSave={async (c) => { const ok = await ctx.upsertClient(c); if (ok) setEditing(false); }} />}
      {billSel && <InvoiceModal ctx={ctx} clientId={client.id} jobIds={billSel} onClose={() => setBillSel(null)} />}
      {inviting && <InviteModal ctx={ctx} clientId={client.id} onClose={() => setInviting(false)} />}
      {confirmDel && (
        <Modal onClose={() => setConfirmDel(false)} title="Delete this client?">
          <p className="muted" style={{ margin: 0, fontSize: 14 }}>This also removes all {mine.length} job{mine.length === 1 ? "" : "s"} and {myInv.length} invoice record{myInv.length === 1 ? "" : "s"} on file for them. This can't be undone.</p>
          <div className="row" style={{ justifyContent: "flex-end" }}>
            <button onClick={() => setConfirmDel(false)} className="btn ghost">Keep client</button>
            <button onClick={() => { ctx.deleteClient(client.id); go("/clients"); }} className="btn danger">Delete</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
function Info({ icon, label, value }) {
  return <div><div className="info-l">{icon}{label}</div><div className="info-v">{value || <span className="muted">—</span>}</div></div>;
}

/* ---- billing (admins) ------------------------------------------------------- */
function BillingPage({ ctx, tab, toBill }) {
  const { clients, jobs, invoices, billingReady } = ctx;
  const [seenAt] = useState(() => recall("billing_seen"));
  useEffect(() => { remember("billing_seen", new Date().toISOString()); }, []);
  const [sel, setSel] = useState({ clientId: null, ids: new Set() });
  const [modal, setModal] = useState(null);
  const month = today().slice(0, 7);
  const monthInv = invoices.filter((i) => (i.date || "").slice(0, 7) === month);
  const monthTotal = monthInv.reduce((t, i) => t + (Number(i.amount) || 0), 0);
  const groups = useMemo(() => {
    const g = {};
    for (const j of toBill) (g[j.clientId] ||= []).push(j);
    return Object.entries(g)
      .map(([cid, js]) => ({ client: clients.find((c) => c.id === cid), cid, jobs: js.sort((a, b) => (a.completedAt < b.completedAt ? -1 : 1)) }))
      .sort((a, b) => clientLabel(a.client).localeCompare(clientLabel(b.client)));
  }, [toBill, clients]);
  const oldest = toBill.reduce((m, j) => (!m || (j.completedAt && j.completedAt < m) ? j.completedAt : m), "");

  const toggle = (cid, id) => setSel((s) => {
    const ids = new Set(s.clientId === cid ? s.ids : []);
    ids.has(id) ? ids.delete(id) : ids.add(id);
    return { clientId: ids.size ? cid : null, ids };
  });
  const selectAll = (cid, js) => setSel((s) => (s.clientId === cid && s.ids.size === js.length ? { clientId: null, ids: new Set() } : { clientId: cid, ids: new Set(js.map((j) => j.id)) }));

  if (!billingReady) return (
    <div>
      <PageHead title="Billing" />
      <div className="note amber">Billing needs one database update before it can be used. In Supabase, open SQL Editor, paste the contents of <b>supabase/update-billing.sql</b>, and click Run. Then reload this page.</div>
    </div>
  );

  return (
    <div>
      <PageHead title="Billing" sub="Completed jobs land here. Bill them in QuickBooks, then mark them invoiced and attach the PDF." />
      <div className="grid g4" style={{ marginBottom: 18 }}>
        <Stat icon={<Receipt size={15} />} label="Jobs ready to bill" value={toBill.length} detail={oldest ? `Oldest completed ${fmtDate(oldest)}` : "All caught up"} />
        <Stat icon={<Building2 size={15} />} label="Clients waiting" value={groups.length} />
        <Stat icon={<DollarSign size={15} />} label="Invoiced this month" value={money(monthTotal)} detail={`${monthInv.length} invoice${monthInv.length === 1 ? "" : "s"} recorded`} />
        <Stat icon={<FileText size={15} />} label="All invoices" value={invoices.length} onClick={() => go("/billing/invoices")} />
      </div>
      <div className="tabs">
        <a href="#/billing" className={tab === "ready" ? "on" : ""}>Ready to bill <span className="count">{toBill.length}</span></a>
        <a href="#/billing/invoices" className={tab === "invoices" ? "on" : ""}>Invoices <span className="count">{invoices.length}</span></a>
      </div>

      {tab === "ready" && (groups.length === 0 ? <Empty>Nothing waiting. Completed jobs show up here automatically.</Empty> : (
        <div className="stack">
          {groups.map(({ client, cid, jobs: js }) => {
            const picked = sel.clientId === cid ? sel.ids : new Set();
            return (
              <div key={cid} className="card flush">
                <div className="card-h" style={{ padding: "14px 16px", margin: 0, borderBottom: "1px solid var(--line2)" }}>
                  <div className="row" style={{ gap: 10 }}>
                    <input type="checkbox" className="cb" checked={picked.size === js.length} onChange={() => selectAll(cid, js)} aria-label={`Select all jobs for ${clientLabel(client)}`} />
                    <div>
                      <h2><a href={`#/clients/${cid}`} style={{ color: "inherit", textDecoration: "none" }}>{clientLabel(client)}</a></h2>
                      <div className="sub">{js.length} job{js.length === 1 ? "" : "s"} to bill</div>
                    </div>
                  </div>
                  <button className="btn primary sm" disabled={!picked.size} onClick={() => setModal({ clientId: cid, jobIds: [...picked] })}>
                    <Receipt size={14} /> Mark {picked.size || ""} invoiced
                  </button>
                </div>
                <div className="tbl-wrap">
                  <table className="tbl cards">
                    <tbody>
                      {js.map((j) => (
                        <tr key={j.id}>
                          <td style={{ width: 34 }}><input type="checkbox" className="cb" checked={picked.has(j.id)} onChange={() => toggle(cid, j.id)} aria-label="Select job" /></td>
                          <td style={{ whiteSpace: "nowrap" }}>
                            <a href={`#/jobs/${j.id}`} className="strong" style={{ color: "var(--ink)" }}>{fmtDate(j.jobDate)}</a>
                            {seenAt && j.updatedAt && j.updatedAt > seenAt && <> <span className="new-pill">NEW</span></>}
                            {j.reference && <div className="small muted">{j.reference}</div>}
                          </td>
                          <td><ServiceChips job={j} /></td>
                          <td className="small muted" style={{ whiteSpace: "nowrap" }}>Completed {fmtShort(j.completedAt)}{ctx.who(j.completedBy) && <div>by {ctx.who(j.completedBy)}</div>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
        </div>
      ))}
      {tab === "invoices" && <InvoicesList ctx={ctx} />}
      {modal && <InvoiceModal ctx={ctx} clientId={modal.clientId} jobIds={modal.jobIds} onClose={() => setModal(null)} onDone={() => setSel({ clientId: null, ids: new Set() })} />}
    </div>
  );
}

function InvoicesList({ ctx }) {
  const { invoices, clients, jobs, openInvoiceFile } = ctx;
  const [q, setQ] = useState("");
  const [client, setClient] = useState("");
  const [open, setOpen] = useState(() => hashQuery().open || null);
  const list = invoices
    .filter((i) => (!client || i.clientId === client) && `${i.number} ${clientLabel(clients.find((c) => c.id === i.clientId))} ${i.notes}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => ((a.date || "") < (b.date || "") ? 1 : -1));
  const total = list.reduce((t, i) => t + (Number(i.amount) || 0), 0);
  const inv = invoices.find((i) => i.id === open);
  return (
    <div>
      <div className="toolbar">
        <div className="search"><Search size={16} /><input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search invoice #, client, notes" /></div>
        <select className="input" value={client} onChange={(e) => setClient(e.target.value)} aria-label="Client">
          <option value="">All clients</option>
          {[...clients].sort((a, b) => clientLabel(a).localeCompare(clientLabel(b))).map((c) => <option key={c.id} value={c.id}>{clientLabel(c)}</option>)}
        </select>
        <span className="spacer" />
        {list.length > 0 && <span className="small muted">{list.length} invoice{list.length === 1 ? "" : "s"} · <b className="num" style={{ color: "var(--ink)" }}>{money(total)}</b></span>}
      </div>
      {list.length === 0 ? <Empty>{invoices.length ? "No invoices match." : "No invoices yet. Mark jobs invoiced from “Ready to bill.”"}</Empty> : (
        <div className="card flush"><div className="tbl-wrap">
          <table className="tbl cards">
            <thead><tr><th>Invoice #</th><th>Client</th><th>Date</th><th className="r">Jobs</th><th className="r">Amount</th><th>File</th></tr></thead>
            <tbody>
              {list.map((i) => (
                <tr key={i.id} className="click" onClick={() => setOpen(i.id)}>
                  <td className="strong">{i.number || <span className="muted">No number</span>}</td>
                  <td>{clientLabel(clients.find((c) => c.id === i.clientId))}</td>
                  <td className="num" style={{ whiteSpace: "nowrap" }}>{fmtDate(i.date)}</td>
                  <td className="r num" data-l="Jobs">{jobs.filter((j) => j.invoiceId === i.id).length}</td>
                  <td className="r num" data-l="Amount">{money(i.amount)}</td>
                  <td onClick={(e) => e.stopPropagation()}>{i.filePath ? <button className="link" onClick={() => openInvoiceFile(i)}><FileText size={14} /> PDF</button> : <button className="link" onClick={() => setOpen(i.id)}><Paperclip size={13} /> Attach</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div></div>
      )}
      {inv && <InvoiceModal ctx={ctx} invoice={inv} clientId={inv.clientId} jobIds={jobs.filter((j) => j.invoiceId === inv.id).map((j) => j.id)} onClose={() => setOpen(null)} />}
    </div>
  );
}

/* Create a new invoice for some jobs, or view/edit an existing one. */
function InvoiceModal({ ctx, invoice, clientId, jobIds, onClose, onDone }) {
  const { jobs, clients } = ctx;
  const [f, setF] = useState({
    number: invoice?.number || "", date: invoice?.date || today(),
    amount: invoice?.amount ?? "", notes: invoice?.notes || "",
  });
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [confirmDel, setConfirmDel] = useState(false);
  const fileRef = useRef(null);
  const js = jobs.filter((j) => jobIds.includes(j.id)).sort((a, b) => (a.jobDate < b.jobDate ? -1 : 1));
  const client = clients.find((c) => c.id === clientId);
  const pick = (fl) => {
    if (!fl) return;
    if (fl.size > 20 * 1024 * 1024) { setErr("That file is over 20 MB."); return; }
    if (!/pdf|png|jpe?g/i.test(fl.type || fl.name)) { setErr("Attach a PDF (or a PNG/JPG photo)."); return; }
    setErr(""); setFile(fl);
  };
  const save = async () => {
    if (busy) return;
    setBusy(true); setErr("");
    const r = invoice
      ? await ctx.updateInvoice(invoice, f, file)
      : await ctx.createInvoice({ clientId, jobIds, ...f, file });
    setBusy(false);
    if (!r.ok) { setErr(r.error); return; }
    if (!invoice) success(js.length === 1 ? "Marked invoiced" : `${js.length} jobs invoiced`, false);
    onDone?.(); onClose();
  };
  const remove = async () => {
    setBusy(true);
    const r = await ctx.deleteInvoice(invoice);
    setBusy(false);
    if (!r.ok) { setErr(r.error); setConfirmDel(false); return; }
    onClose();
  };

  if (confirmDel) return (
    <Modal onClose={() => setConfirmDel(false)} title="Delete this invoice record?">
      <p className="muted" style={{ margin: 0, fontSize: 14, lineHeight: 1.5 }}>Its {js.length} job{js.length === 1 ? "" : "s"} go back to “Ready to bill”{invoice.filePath ? " and the attached file is deleted" : ""}. This doesn't touch QuickBooks.</p>
      <div className="row" style={{ justifyContent: "flex-end" }}>
        <button className="btn ghost" onClick={() => setConfirmDel(false)}>Keep it</button>
        <button className="btn danger" disabled={busy} onClick={remove}>{busy ? "Deleting…" : "Delete invoice"}</button>
      </div>
    </Modal>
  );

  return (
    <Modal wide onClose={onClose} title={invoice ? `Invoice ${invoice.number || ""}`.trim() : "Mark as invoiced"}>
      <div className="small muted">{clientLabel(client)} · {js.length} job{js.length === 1 ? "" : "s"}</div>
      <div className="card flush" style={{ maxHeight: 200, overflowY: "auto" }}>
        <div className="rows">
          {js.map((j) => (
            <a key={j.id} href={`#/jobs/${j.id}`} className="rowlink" style={{ padding: "9px 14px" }} onClick={onClose}>
              <div className="main-c">
                <div className="t" style={{ fontSize: 13.5 }}>{fmtDate(j.jobDate)}{j.reference && <span className="muted" style={{ fontWeight: 500 }}> · {j.reference}</span>}</div>
                <div className="s" style={{ marginTop: 4 }}><ServiceChips job={j} /></div>
              </div>
              <ExternalLink size={13} className="muted" />
            </a>
          ))}
        </div>
      </div>
      <div className="fields">
        <Field label="QuickBooks invoice #"><input className="input" autoFocus={!invoice} value={f.number} onChange={(e) => setF({ ...f, number: e.target.value })} placeholder="e.g. 1042" /></Field>
        <Field label="Invoice date"><input className="input" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <NumField label="Amount ($)" value={f.amount} onChange={(v) => setF({ ...f, amount: v })} money />
      </div>
      <Field label="Notes (optional)"><input className="input" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} placeholder="Anything to remember about this invoice" /></Field>
      <div>
        <div className="field"><span>Invoice PDF</span></div>
        <div className={"drop" + (file || invoice?.filePath ? " has" : "")} onClick={() => fileRef.current?.click()}
          onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files?.[0]); }}>
          {file ? <span className="row" style={{ gap: 8 }}><Paperclip size={14} /> {file.name} <span className="muted small">({Math.round(file.size / 1024)} KB) — click to change</span></span>
            : invoice?.filePath ? <span className="row" style={{ gap: 8 }}><FileText size={14} /> {invoice.fileName || "Attached file"} <span className="muted small">— click to replace</span></span>
            : <span><Upload size={14} style={{ verticalAlign: -2 }} /> Choose the QuickBooks PDF, or drop it here. Optional.</span>}
        </div>
        <input ref={fileRef} type="file" accept="application/pdf,image/png,image/jpeg" style={{ display: "none" }} onChange={(e) => pick(e.target.files?.[0])} />
        {invoice?.filePath && !file && <button className="link" style={{ marginTop: 8 }} onClick={() => ctx.openInvoiceFile(invoice)}><FileText size={14} /> Open current file</button>}
      </div>
      {err && <div className="note red">{err}</div>}
      <div className="row">
        {invoice && <button className="link red" onClick={() => setConfirmDel(true)}><Trash2 size={13} /> Delete invoice</button>}
        <span className="spacer" />
        <button className="btn ghost" onClick={onClose}>Cancel</button>
        <button className="btn primary" disabled={busy} onClick={save}>{busy ? "Saving…" : invoice ? "Save" : `Mark ${js.length} job${js.length === 1 ? "" : "s"} invoiced`}</button>
      </div>
    </Modal>
  );
}

/* ---- settings ---------------------------------------------------------------- */
function SettingsPage({ ctx, tab }) {
  const { isAdmin } = ctx;
  const tabs = [["account", "Your account", <User size={15} />]];
  if (isAdmin) tabs.push(["team", "Team", <Users size={15} />], ["company", "Company & email", <Briefcase size={15} />], ["rates", "Rates", <Sliders size={15} />], ["data", "Data", <Database size={15} />]);
  const cur = tabs.some(([k]) => k === tab) ? tab : "account";
  return (
    <div>
      <PageHead title="Settings" />
      <div className="tabs">{tabs.map(([k, label, icon]) => <a key={k} href={`#/settings/${k}`} className={cur === k ? "on" : ""}>{icon}{label}</a>)}</div>
      {cur === "account" && <AccountSettings ctx={ctx} />}
      {cur === "team" && <Team ctx={ctx} />}
      {cur === "company" && <CompanySettings ctx={ctx} />}
      {cur === "rates" && <RatesSettings />}
      {cur === "data" && <DataSettings ctx={ctx} />}
    </div>
  );
}

function AccountSettings({ ctx }) {
  const { me, setMe } = ctx;
  const [name, setName] = useState(me.full_name || "");
  const [msg, setMsg] = useState("");
  const [pwDone, setPwDone] = useState(false);
  const saveName = async () => {
    const { data, error } = await sb.from("profiles").update({ full_name: name.trim() }).eq("id", me.id).select("id");
    if (error || !data?.length) { setMsg("Couldn't save" + (error?.message ? " — " + error.message : ". Reload the page and try again.")); return; }
    setMe({ ...me, full_name: name.trim() }); setMsg("Saved."); ctx.refresh();
  };
  return (
    <div className="grid g2" style={{ alignItems: "start" }}>
      <div className="card stack" style={{ gap: 12 }}>
        <div className="card-h" style={{ margin: 0 }}><h2>Profile</h2></div>
        <Field label="Display name" hint="Shown on jobs, in messages to customers and in notifications."><input className="input" value={name} onChange={(e) => { setName(e.target.value); setMsg(""); }} /></Field>
        <Field label="Email (sign-in)"><input className="input" value={me.email} disabled /></Field>
        <div className="row"><button className="btn primary" disabled={name.trim() === (me.full_name || "")} onClick={saveName}>Save name</button>{msg && <span className="small muted">{msg}</span>}</div>
        <div className="small muted">Access level: <b>{me.role === "admin" ? "Admin" : "Staff"}</b></div>
        <div><button className="btn ghost" onClick={ctx.signOut}><LogOut size={15} /> Sign Out</button></div>
      </div>
      <div className="stack">
        <AppearancePicker />
        {ctx.portalReady && (
          <div className="card">
            <div className="card-h"><div><h2>Notifications</h2><div className="sub">In the portal and by email</div></div></div>
            <label className="row" style={{ gap: 10, cursor: "pointer", flexWrap: "nowrap" }}>
              <input type="checkbox" className="cb" checked={me.notify_client_activity !== false} onChange={async (e) => {
                const v = e.target.checked;
                const { error } = await sb.from("profiles").update({ notify_client_activity: v }).eq("id", me.id);
                if (!error) setMe({ ...me, notify_client_activity: v });
              }} />
              <span>Notify me about client activity<span className="small muted" style={{ display: "block" }}>New sign-ups, job requests, delivery alerts and messages</span></span>
            </label>
          </div>
        )}
        <div className="card">
          <div className="card-h"><h2>Change password</h2></div>
          {pwDone ? <div className="note green">Password changed.</div> : <PasswordForm me={me} onDone={() => setPwDone(true)} />}
        </div>
      </div>
    </div>
  );
}

function CompanySettings({ ctx }) {
  const { settings, billingReady } = ctx;
  const [f, setF] = useState(() => ({
    company_name: settings?.company_name || "Best 3PL", company_address: settings?.company_address || "",
    company_phone: settings?.company_phone || "", company_email: settings?.company_email || "",
    billing_emails: settings?.billing_emails || "",
  }));
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);
  const [test, setTest] = useState(null);
  if (!billingReady || !settings) return <div className="note amber">Company settings need the billing database update. See Settings → Data.</div>;
  const set = (k, v) => { setF({ ...f, [k]: v }); setMsg(""); };
  const emails = f.billing_emails.split(",").map((s) => s.trim()).filter(Boolean);
  const bad = emails.filter((e) => !/^\S+@\S+\.\S+$/.test(e));
  const save = async () => {
    setBusy(true);
    const r = await ctx.saveSettings({ ...f, billing_emails: emails.join(", ") });
    setBusy(false);
    setMsg(r.ok ? "Saved." : "Couldn't save — " + r.error);
  };
  return (
    <div className="grid g2" style={{ alignItems: "start" }}>
      <div className="card stack" style={{ gap: 12 }}>
        <div className="card-h" style={{ margin: 0 }}><h2>Company details</h2></div>
        <Field label="Company name"><input className="input" value={f.company_name} onChange={(e) => set("company_name", e.target.value)} /></Field>
        <Field label="Address"><textarea className="input" value={f.company_address} onChange={(e) => set("company_address", e.target.value)} style={{ minHeight: 60 }} /></Field>
        <div className="fields">
          <Field label="Phone"><input className="input" value={f.company_phone} onChange={(e) => set("company_phone", e.target.value)} /></Field>
          <Field label="Email"><input className="input" value={f.company_email} onChange={(e) => set("company_email", e.target.value)} /></Field>
        </div>
      </div>
      <div className="card stack" style={{ gap: 12 }}>
        <div className="card-h" style={{ margin: 0 }}><div><h2>Completed-job emails</h2><div className="sub">Who gets emailed when a job is marked complete</div></div></div>
        <Field label="Send to" hint="Separate several addresses with commas. Leave empty to keep using the address set in Netlify.">
          <input className="input" value={f.billing_emails} onChange={(e) => set("billing_emails", e.target.value)} placeholder="billing@yourcompany.com" />
        </Field>
        {bad.length > 0 && <div className="note red">These don't look like email addresses: {bad.join(", ")}</div>}
        <div className="row">
          <button className="btn ghost sm" disabled={testing} onClick={async () => { setTesting(true); setTest(null); const r = await apiPost("/api/notify", { action: "test" }); setTesting(false); setTest(r); }}><Mail size={14} /> {testing ? "Sending…" : "Send Test Email"}</button>
        </div>
        {test && (test.ok ? <div className="note green">Sent to {test.to}. Check your inbox (and spam folder).</div> : <div className="note red">Email isn't working yet: {test.error}</div>)}
        <div className="small muted">The test goes to your own sign-in email and shows the exact reason if sending fails.</div>
      </div>
      {ctx.portalReady && (
        <div className="card stack" style={{ gap: 12 }}>
          <div className="card-h" style={{ margin: 0 }}><div><h2>Client portal</h2><div className="sub">What customers can see on their orders</div></div></div>
          <label className="row" style={{ gap: 10, cursor: "pointer", flexWrap: "nowrap" }}>
            <input type="checkbox" className="cb" checked={!!settings.client_show_costs} onChange={async (e) => { const r = await ctx.saveSettings({ client_show_costs: e.target.checked }); setMsg(r.ok ? "Saved." : "Couldn't save — " + r.error); }} />
            <span>Show freight and labor costs to clients<span className="small muted" style={{ display: "block" }}>Off by default. Internal notes are never shown.</span></span>
          </label>
        </div>
      )}
      <div className="row"><button className="btn primary" disabled={busy || bad.length > 0} onClick={save}>{busy ? "Saving…" : "Save settings"}</button>{msg && <span className="small muted">{msg}</span>}</div>
    </div>
  );
}

function RatesSettings() {
  const rows = [
    ["Prep · Amazon/Walmart (FNSKU + box labels)", "per unit"], ["Prep · Box labels only", "per unit"],
    ["Cross docking", "per pallet"], ["Sanitization", "per unit"], ["Storage", "per pallet, per month"],
    ["Freight", "cost + markup"], ["Box making", "per box"], ["Other labor", "per hour"],
  ];
  return (
    <div className="card">
      <div className="card-h"><div><h2>Rates</h2><div className="sub">Coming next: automatic billing totals on every job</div></div><span className="badge gray">Not Set Up Yet</span></div>
      <p className="muted" style={{ fontSize: 14, marginTop: 0, lineHeight: 1.55, maxWidth: 680 }}>
        Once your rate sheet is in, each completed job will show what it should be billed, and Billing will total it per client. Send over your pricing template and these will be filled in. The units below are placeholders until then.
      </p>
      <table className="tbl">
        <thead><tr><th>Service</th><th>Charged</th><th className="r">Rate</th></tr></thead>
        <tbody>{rows.map(([s, u]) => <tr key={s}><td>{s}</td><td className="muted">{u}</td><td className="r"><input className="input mono" disabled placeholder="$0.00" style={{ width: 110, textAlign: "right" }} /></td></tr>)}</tbody>
      </table>
    </div>
  );
}

function DataSettings({ ctx }) {
  const { jobs, clients, invoices, billingReady } = ctx;
  return (
    <div className="stack">
      <div className="card">
        <div className="card-h"><div><h2>Export</h2><div className="sub">Every job, with services, billing status and invoice numbers</div></div></div>
        <button className="btn ghost" onClick={() => exportCSV(jobs, clients, invoices)} disabled={!jobs.length}><Download size={15} /> Download all jobs (CSV)</button>
        <p className="small muted" style={{ marginBottom: 0 }}>Supabase's free plan keeps no automatic backups, so download this now and then.</p>
      </div>
      <div className="card">
        <div className="card-h"><div><h2>Database status</h2></div></div>
        {billingReady ? <div className="note green"><ShieldCheck size={14} style={{ verticalAlign: -2 }} /> Billing update installed.</div>
          : <div className="note amber">The billing update hasn't been run yet. In Supabase → SQL Editor, paste <b>supabase/update-billing.sql</b> and click Run.</div>}
        <div style={{ height: 8 }} />
        {ctx.portalReady ? <div className="note green"><ShieldCheck size={14} style={{ verticalAlign: -2 }} /> Client portal update installed.</div>
          : <div className="note amber">The client portal update hasn't been run yet. In Supabase → SQL Editor, paste <b>supabase/update-client-portal.sql</b> and click Run.</div>}
      </div>
      <div className="card">
        <div className="card-h"><div><h2>Bring over the old portal's data</h2><div className="sub">One-time copy from the old shared-code portal</div></div></div>
        <LegacyImport refresh={ctx.refresh} />
      </div>
    </div>
  );
}

/* ---- team (admins) ------------------------------------------------------------ */
function tempPassword() {
  const abc = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  const pick = new Uint32Array(12);
  crypto.getRandomValues(pick);
  return Array.from(pick, (n) => abc[n % abc.length]).join("");
}

function Team({ ctx }) {
  const { me, team, refresh, jobs } = ctx;
  const [adding, setAdding] = useState(false);
  const [resetting, setResetting] = useState(null);
  const [renaming, setRenaming] = useState(null);
  const [handoff, setHandoff] = useState(null);
  const [err, setErr] = useState("");
  const people = team.filter((p) => p.role !== "client" && !p.client_id).sort((a, b) => (a.role === b.role ? (a.full_name || a.email).localeCompare(b.full_name || b.email) : a.role === "admin" ? -1 : 1));
  const month = today().slice(0, 7);
  const logged = (id) => jobs.filter((j) => j.createdBy === id && (j.jobDate || "").slice(0, 7) === month).length;
  const setRole = async (p, role) => {
    setErr("");
    const { error } = await sb.from("profiles").update({ role }).eq("id", p.id).select("id").single();
    if (error) setErr(`Couldn't change ${p.full_name || p.email}'s access — ${error.message}`);
    refresh();
  };
  return (
    <div>
      <div className="row" style={{ marginBottom: 14 }}>
        <p className="muted" style={{ fontSize: 13.5, margin: 0, maxWidth: 640, lineHeight: 1.5, flex: 1 }}>
          <b>Staff</b> log and manage clients and jobs. <b>Admins</b> also see Billing, manage the team and settings, and can delete clients. <b>No access</b> switches a login off without deleting it.
        </p>
        <button onClick={() => setAdding(true)} className="btn primary"><UserPlus size={16} /> Add team member</button>
      </div>
      {err && <div className="note red" style={{ marginBottom: 12 }}>{err}</div>}
      <div className="card flush"><div className="tbl-wrap">
        <table className="tbl cards">
          <thead><tr><th>Name</th><th className="r">Jobs logged this month</th><th>Access</th><th></th></tr></thead>
          <tbody>
            {people.map((p) => (
              <tr key={p.id}>
                <td><div className="strong">{p.full_name || <span className="muted">No name yet</span>}{p.id === me.id && <span className="muted" style={{ fontWeight: 500 }}> · you</span>} <button className="link" style={{ marginLeft: 6 }} onClick={() => setRenaming(p)}><Pencil size={12} /> {p.full_name ? "Rename" : "Add name"}</button></div><div className="small muted">{p.email}{p.must_change_password ? " · hasn't set their own password yet" : ""}</div></td>
                <td className="r num" data-l="Jobs logged this month">{logged(p.id)}</td>
                <td>
                  <select className="input" value={p.role} disabled={p.id === me.id} title={p.id === me.id ? "You can't change your own access" : "Access level"} onChange={(e) => setRole(p, e.target.value)} style={{ width: 130, padding: "7px 9px" }}>
                    <option value="admin">Admin</option><option value="staff">Staff</option><option value="none">No access</option>
                  </select>
                </td>
                <td className="r"><button onClick={() => setResetting(p)} className="btn ghost sm"><KeyRound size={13} /> Reset password</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div></div>
      {renaming && <RenameModal person={renaming} onClose={() => setRenaming(null)} onSaved={(name) => { if (renaming.id === me.id) ctx.setMe({ ...me, full_name: name }); setRenaming(null); refresh(); }} />}
      {adding && <AddMember onClose={() => setAdding(false)} onAdded={(h) => { setAdding(false); setHandoff(h); refresh(); }} />}
      {resetting && <ResetPassword person={resetting} onClose={() => setResetting(null)} onReset={(h) => { setResetting(null); setHandoff(h); refresh(); }} />}
      {handoff && (
        <Modal onClose={() => setHandoff(null)} title={handoff.isReset ? "Password reset" : "Team member added"}>
          <p className="muted" style={{ fontSize: 14, margin: 0, lineHeight: 1.5 }}>Send {handoff.name || "them"} these sign-in details. They'll choose their own password the first time they sign in. This temporary password isn't shown again.</p>
          <CopyBlock text={`Best 3PL portal: ${window.location.origin}\nEmail: ${handoff.email}\nTemporary password: ${handoff.password}`} />
          <div className="row" style={{ justifyContent: "flex-end" }}><button onClick={() => setHandoff(null)} className="btn primary">Done</button></div>
        </Modal>
      )}
    </div>
  );
}

function RenameModal({ person, onClose, onSaved }) {
  const [name, setName] = useState(person.full_name || "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const save = async () => {
    const v = name.trim();
    if (!v || busy) return;
    setBusy(true); setErr("");
    const { data, error } = await sb.from("profiles").update({ full_name: v }).eq("id", person.id).select("id");
    setBusy(false);
    if (error || !data?.length) { setErr("Couldn't save the name" + (error?.message ? " — " + error.message : ". Only an admin can rename someone else.")); return; }
    onSaved(v);
  };
  return (
    <Modal onClose={onClose} title="Display name">
      <div className="small muted">{person.email}</div>
      <Field label="Name" hint="Shown on jobs, in messages to customers (for example “Billy | Best 3PL”) and in notifications.">
        <input className="input" autoFocus value={name} maxLength={80} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && save()} placeholder="e.g. Billy" />
      </Field>
      {err && <div className="note red">{err}</div>}
      <div className="row" style={{ justifyContent: "flex-end" }}>
        <button className="btn ghost" onClick={onClose}>Cancel</button>
        <button className="btn primary" disabled={!name.trim() || busy} onClick={save}>{busy ? "Saving…" : "Save Name"}</button>
      </div>
    </Modal>
  );
}

function AddMember({ onClose, onAdded }) {
  const [m, setM] = useState({ full_name: "", email: "", role: "staff" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const valid = m.full_name.trim() && /^\S+@\S+\.\S+$/.test(m.email.trim());
  const add = async () => {
    if (busy || !valid) return;
    setBusy(true); setErr("");
    const password = tempPassword();
    const email = m.email.trim().toLowerCase();
    const r = await apiPost("/api/team", { action: "add", full_name: m.full_name.trim(), email, role: m.role, password });
    setBusy(false);
    if (!r.ok) { setErr(r.error || "Couldn't add that team member."); return; }
    onAdded({ name: m.full_name.trim(), email, password, isReset: false });
  };
  return (
    <Modal onClose={onClose} title="Add team member">
      <Field label="Name"><input className="input" autoFocus value={m.full_name} onChange={(e) => setM({ ...m, full_name: e.target.value })} placeholder="e.g. Ara" /></Field>
      <Field label="Email (this is what they sign in with)"><input className="input" type="email" value={m.email} onChange={(e) => setM({ ...m, email: e.target.value })} placeholder="name@company.com" /></Field>
      <Field label="Access">
        <select className="input" value={m.role} onChange={(e) => setM({ ...m, role: e.target.value })}>
          <option value="staff">Staff — log and manage clients and jobs</option>
          <option value="admin">Admin — staff, plus billing, team and settings</option>
        </select>
      </Field>
      <div className="small muted">You'll get a temporary password to pass along. No email is sent.</div>
      {err && <div className="note red">{err}</div>}
      <div className="row" style={{ justifyContent: "flex-end" }}>
        <button onClick={onClose} className="btn ghost">Cancel</button>
        <button disabled={!valid || busy} onClick={add} className="btn primary">{busy ? "Adding…" : "Add team member"}</button>
      </div>
    </Modal>
  );
}

function ResetPassword({ person, onClose, onReset }) {
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const name = person.full_name || person.email;
  const reset = async () => {
    if (busy) return;
    setBusy(true); setErr("");
    const password = tempPassword();
    const r = await apiPost("/api/team", { action: "reset_password", id: person.id, password });
    setBusy(false);
    if (!r.ok) { setErr(r.error || "Couldn't reset that password."); return; }
    onReset({ name, email: person.email, password, isReset: true });
  };
  return (
    <Modal onClose={onClose} title={`Reset ${name}'s password?`}>
      <p className="muted" style={{ fontSize: 14, margin: 0, lineHeight: 1.5 }}>Their current password stops working. You'll get a temporary one to pass along, and they'll choose a new one when they sign in.</p>
      {err && <div className="note red">{err}</div>}
      <div className="row" style={{ justifyContent: "flex-end" }}>
        <button onClick={onClose} className="btn ghost">Keep current password</button>
        <button onClick={reset} disabled={busy} className="btn primary">{busy ? "Resetting…" : "Reset password"}</button>
      </div>
    </Modal>
  );
}

function LegacyImport({ refresh }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState(null);
  const run = async () => {
    if (busy || !code.trim()) return;
    setBusy(true); setErr(""); setDone(null);
    try { setDone(await importLegacy(code.trim())); await refresh(); }
    catch (e) { setErr(e.message || "The import didn't finish."); }
    setBusy(false);
  };
  return (
    <div>
      <p className="muted" style={{ fontSize: 13.5, margin: "0 0 12px", lineHeight: 1.5, maxWidth: 640 }}>
        Enter the old access code to copy its clients and jobs in. Safe to run more than once — anything already brought over is skipped, and the old portal isn't changed.
      </p>
      <div className="row" style={{ alignItems: "flex-end" }}>
        <div style={{ flex: "1 1 220px", maxWidth: 300 }}>
          <Field label="Old access code"><input className="input" type="password" value={code} onChange={(e) => { setCode(e.target.value); setErr(""); }} onKeyDown={(e) => e.key === "Enter" && run()} /></Field>
        </div>
        <button onClick={run} disabled={busy || !code.trim()} className="btn primary"><Upload size={15} /> {busy ? "Bringing data over…" : "Bring data over"}</button>
      </div>
      {err && <div className="note red" style={{ marginTop: 12 }}>{err}</div>}
      {done && (
        <div className="note green" style={{ marginTop: 12 }}>
          <ShieldCheck size={14} style={{ verticalAlign: -2 }} /> Done. Clients: {done.clientsAdded} added, {done.clientsFound - done.clientsAdded} already here. Jobs: {done.jobsAdded} added, {done.jobsFound - done.jobsAdded - done.orphans} already here.
          {done.orphans > 0 && <> {done.orphans} job{done.orphans === 1 ? "" : "s"} skipped because {done.orphans === 1 ? "its" : "their"} client no longer exists in the old portal.</>}
        </div>
      )}
    </div>
  );
}

/* ---- mount -------------------------------------------------------------------- */
const rootEl = document.getElementById("root");
if (rootEl) createRoot(rootEl).render(<App />);
