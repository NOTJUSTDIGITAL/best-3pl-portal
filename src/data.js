/* Data layer: Supabase connection, database <-> screen shapes, and helpers. */
import { createClient } from "@supabase/supabase-js";

export let sb = null; // Supabase client, created once the site's settings load

export async function initBackend() {
  const res = await fetch("/api/config");
  if (!res.ok) throw new Error("config");
  const cfg = await res.json();
  if (!cfg.supabaseUrl || !cfg.supabaseKey) throw new Error("config");
  sb = createClient(cfg.supabaseUrl, cfg.supabaseKey);
}

export async function apiPost(path, payload) {
  try {
    const { data: s } = await sb.auth.getSession();
    const token = s?.session?.access_token;
    const res = await fetch(path, {
      method: "POST",
      headers: { "content-type": "application/json", ...(token ? { authorization: "Bearer " + token } : {}) },
      body: JSON.stringify(payload),
    });
    let data = {};
    try { data = await res.json(); } catch {}
    return { ...data, ok: res.ok };
  } catch {
    return { ok: false, error: "Couldn't reach the server. Check your connection and try again." };
  }
}

/* The database returns at most 1,000 rows per request, so read in pages. */
export async function fetchRows(table, columns = "*") {
  const PAGE = 1000;
  let out = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await sb.from(table).select(columns).order("created_at").order("id").range(from, from + PAGE - 1);
    if (error) throw error;
    out = out.concat(data);
    if (data.length < PAGE) return out;
  }
}

export async function fetchAll(isAdmin) {
  const [c, j] = await Promise.all([fetchRows("clients"), fetchRows("jobs")]);
  // Columns added by later database updates may not exist yet; fall back so the
  // portal keeps working until each update has been run.
  let p;
  try { p = await fetchRows("profiles", "id, email, full_name, role, must_change_password, created_at, client_id, notify_client_activity"); }
  catch { p = await fetchRows("profiles", "id, email, full_name, role, must_change_password, created_at"); }
  let invoices = [], settings = null, billingReady = true;
  if (isAdmin) {
    try { invoices = (await fetchRows("invoices")).map(invoiceFromRow); } catch { billingReady = false; }
  }
  try {
    const { data, error } = await sb.from("settings").select("*").eq("id", 1).maybeSingle();
    if (error) throw error;
    settings = data;
  } catch { billingReady = false; }
  let deliveries = [], messages = [], invites = [], notifications = [], portalReady = true;
  try {
    const [d, m, i, n] = await Promise.all([fetchRows("deliveries"), fetchRows("messages"), fetchRows("client_invites"), fetchNotifications()]);
    deliveries = d.map(deliveryFromRow); messages = m.map(messageFromRow); invites = i; notifications = n;
  } catch { portalReady = false; }
  return { clients: c.map(clientFromRow), jobs: j.map(jobFromRow), team: p, invoices, settings, billingReady, deliveries, messages, invites, notifications, portalReady };
}

export async function fetchNotifications() {
  const { data, error } = await sb.from("notifications").select("id, kind, title, body, link, created_at, read_at").order("created_at", { ascending: false }).limit(100);
  if (error) throw error;
  return data;
}

/* Everything a client login is allowed to see. Jobs, company details and
   invoices come through database functions that return only their own
   company's rows, with internal notes and costs removed. */
export async function fetchClientData() {
  const one = async (q) => { const { data, error } = await q; if (error) throw error; return data; };
  const [company, jobs, invoices, deliveries, messages, notifications] = await Promise.all([
    one(sb.rpc("client_company")), one(sb.rpc("client_jobs")), one(sb.rpc("client_invoices")),
    fetchRows("deliveries"), fetchRows("messages"), fetchNotifications(),
  ]);
  const co = (company || [])[0] || {};
  return {
    company: { id: co.id, businessName: co.business_name || "", name: co.contact_name || "", phone: co.phone || "", email: co.email || "", address: co.address || "" },
    jobs: (jobs || []).map((r) => jobFromRow({ ...r, client_id: co.id })),
    invoices: (invoices || []).map((r) => invoiceFromRow({ ...r, client_id: co.id })),
    deliveries: deliveries.map(deliveryFromRow), messages: messages.map(messageFromRow), notifications,
  };
}

/* Ask the server to email any notifications that haven't gone out yet.
   Fire-and-forget: the in-portal notification is already saved either way. */
export function flushEmails() { apiPost("/api/notify", {}).catch(() => {}); }

/* ---- shape used on screen  <->  row stored in the database ---------------- */
export const SECTIONS = ["prep", "cross", "sanit", "storage", "freight", "labor"];

export const clientFromRow = (r) => ({
  id: r.id, name: r.contact_name || "", businessName: r.business_name || "",
  address: r.address || "", phone: r.phone || "", email: r.email || "", createdAt: r.created_at,
});
export const clientToRow = (c) => ({
  id: c.id, business_name: c.businessName || "", contact_name: c.name || "",
  phone: c.phone || "", email: c.email || "", address: c.address || "",
});

export function jobFromRow(r) {
  const d = r.details || {};
  const blank = blankSections();
  const j = {
    id: r.id, clientId: r.client_id, jobDate: dateOnly(r.job_date), reference: r.reference || "",
    notes: r.notes || "", status: r.status, completedAt: dateOnly(r.completed_at) || null,
    createdAt: r.created_at, updatedAt: r.updated_at,
    createdBy: r.created_by, updatedBy: r.updated_by, completedBy: r.completed_by, legacyId: r.legacy_id || null,
    billingStatus: r.billing_status || "unbilled", invoiceId: r.invoice_id || null,
    customerNote: r.customer_note || "", requestNote: r.request_note || "", neededBy: dateOnly(r.needed_by) || "",
    requestedBy: r.requested_by || null,
  };
  for (const k of SECTIONS) j[k] = { ...blank[k], ...(d[k] || {}) };
  return j;
}
/* ---- job statuses --------------------------------------------------------- */
export const STATUS = {
  requested:   { label: "Requested",   client: "Request Sent", tone: "blue" },
  accepted:    { label: "Accepted",    client: "Accepted",     tone: "brown" },
  in_progress: { label: "In Progress", client: "In Progress",  tone: "amber" },
  on_hold:     { label: "On Hold",     client: "On Hold",      tone: "red" },
  completed:   { label: "Completed",   client: "Completed",    tone: "green" },
  declined:    { label: "Declined",    client: "Declined",     tone: "gray" },
};
export const isOpen = (j) => j.status === "accepted" || j.status === "in_progress" || j.status === "on_hold";
export const isRequest = (j) => j.status === "requested";

/* Billing fields are left out on purpose: saving a job never touches them.
   The customer note is only sent once the client-portal update is installed. */
export const jobToRow = (j, withPortal = true) => ({
  id: j.id, client_id: j.clientId, job_date: isDate(j.jobDate) ? j.jobDate : null, reference: j.reference || "",
  status: STATUS[j.status] && (withPortal || j.status === "completed") ? j.status : "in_progress",
  completed_at: j.status === "completed" ? (isDate(j.completedAt) ? j.completedAt : today()) : null,
  details: Object.fromEntries(SECTIONS.map((k) => [k, j[k]])), notes: j.notes || "",
  ...(withPortal ? { customer_note: j.customerNote || "" } : {}),
});

export const deliveryFromRow = (r) => ({
  id: r.id, clientId: r.client_id, jobId: r.job_id || null, expectedDate: dateOnly(r.expected_date), carrier: r.carrier || "",
  tracking: r.tracking || "", pallets: r.pallets ?? "", cartons: r.cartons ?? "", notes: r.notes || "", status: r.status,
  receivedAt: r.received_at || null, receivedBy: r.received_by || null, createdAt: r.created_at, createdBy: r.created_by || null,
});
export const messageFromRow = (r) => ({
  id: r.id, clientId: r.client_id, jobId: r.job_id || null, body: r.body, senderId: r.sender_id || null,
  senderName: r.sender_name || "", fromTeam: !!r.from_team, createdAt: r.created_at,
});
export const fmtWhen = (ts) => {
  if (!ts) return "";
  const d = new Date(ts), now = new Date();
  const time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  if (d.toDateString() === now.toDateString()) return time;
  const y = new Date(now); y.setDate(now.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return "Yesterday " + time;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" }) + ", " + time;
};

export const invoiceFromRow = (r) => ({
  id: r.id, clientId: r.client_id, number: r.invoice_number || "", date: dateOnly(r.invoice_date),
  amount: r.amount == null ? "" : Number(r.amount), notes: r.notes || "",
  filePath: r.file_path || null, fileName: r.file_name || null, createdAt: r.created_at, createdBy: r.created_by,
});

/* One-time move of the old shared-code portal's data into the database.
   Safe to run again: records that were already brought over are skipped. */
export async function importLegacy(accessCode) {
  let res;
  try { res = await fetch("/api/store", { headers: { "x-access-code": accessCode } }); }
  catch { throw new Error("Couldn't reach the old portal's data. Check your connection."); }
  if (res.status === 401) throw new Error("That access code didn't match the old portal.");
  if (!res.ok) throw new Error("Couldn't read the old portal's data (error " + res.status + ").");
  const old = await res.json();
  const oldClients = Array.isArray(old.clients) ? old.clients : [];
  const oldJobs = Array.isArray(old.jobs) ? old.jobs : [];
  const stamp = (ms) => ({ created_at: new Date(typeof ms === "number" && ms > 0 ? ms : Date.now()).toISOString() });

  const insertNew = async (table, rows) => {
    let added = 0;
    for (let i = 0; i < rows.length; i += 200) {
      const { data, error } = await sb.from(table)
        .upsert(rows.slice(i, i + 200), { onConflict: "legacy_id", ignoreDuplicates: true })
        .select("id");
      if (error) throw new Error("The database refused part of the import: " + error.message);
      added += data.length;
    }
    return added;
  };

  const clientsAdded = await insertNew("clients", oldClients.map((c) => ({
    legacy_id: String(c.id), business_name: c.businessName || "", contact_name: c.name || "",
    phone: c.phone || "", email: c.email || "", address: c.address || "",
  })));

  const idFor = {};
  for (const r of await fetchRows("clients", "id, legacy_id, created_at")) if (r.legacy_id) idFor[r.legacy_id] = r.id;

  const jobRows = [];
  let orphans = 0;
  for (const raw of oldJobs) {
    const clientId = idFor[String(raw.clientId)];
    if (!clientId) { orphans++; continue; }
    const j = normalizeJob({ ...blankSections(), ...raw });
    const done = j.status === "completed";
    jobRows.push({
      legacy_id: String(j.id), client_id: clientId, job_date: isDate(j.jobDate) ? j.jobDate : null,
      reference: j.reference || "", status: done ? "completed" : "in_progress",
      completed_at: done ? (isDate(j.completedAt) ? j.completedAt : (isDate(j.jobDate) ? j.jobDate : today())) : null,
      details: Object.fromEntries(SECTIONS.map((k) => [k, j[k]])), notes: j.notes || "", ...stamp(j.createdAt),
    });
  }
  const jobsAdded = await insertNew("jobs", jobRows);
  return { clientsFound: oldClients.length, clientsAdded, jobsFound: oldJobs.length, jobsAdded, orphans };
}

/* ---- helpers ------------------------------------------------------------- */
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const newId = () =>
  (typeof crypto !== "undefined" && crypto.randomUUID)
    ? crypto.randomUUID()
    : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (c ^ (Math.random() * 16) >> (c / 4)).toString(16));
const pad2 = (n) => String(n).padStart(2, "0");
export const ymd = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
/* today's date where the user is (not UTC, which rolls over in the evening) */
export const today = () => ymd(new Date());
export const dateOnly = (v) => (typeof v === "string" ? v.slice(0, 10) : "");
export const isDate = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
export const fmtDate = (d) =>
  d ? new Date(d + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—";
export const fmtShort = (d) =>
  d ? new Date(d + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "—";
export const money = (n) =>
  n === "" || n == null || isNaN(Number(n)) ? "—" : "$" + Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const num = (n) => (n === "" || n == null || isNaN(Number(n)) ? "" : Number(n));
export const n0 = (n) => Number(n) || 0;
export const fmtNum = (n) => Number(n || 0).toLocaleString("en-US");

export const PREP_LABEL = {
  amazon_walmart: "Amazon / Walmart — FNSKU + box labels",
  box_labels_only: "Box labels only",
};
export const PREP_SHORT = { amazon_walmart: "Amazon/Walmart", box_labels_only: "Box labels only" };

export const SERVICE_NAMES = {
  prep: "Prep", cross: "Cross docking", sanit: "Sanitization",
  storage: "Storage", freight: "Freight", labor: "Labor",
};

export const newTruck = () => ({ id: uid(), fba: "", cost: "", pallets: "" });

/* freight stores a list of trucks; this also upgrades any older single-truck data */
export function freightTrucks(f) {
  if (!f) return [];
  if (Array.isArray(f.trucks)) return f.trucks;
  if (f.fba || f.cost || f.pallets || (f.trucks && f.trucks !== ""))
    return [{ id: "legacy", fba: f.fba || "", cost: f.cost || "", pallets: f.pallets || "" }];
  return [];
}
export function freightTotals(f) {
  const t = freightTrucks(f).filter((x) => x.fba || x.cost || x.pallets);
  const sum = (k) => t.reduce((a, x) => a + (Number(x[k]) || 0), 0);
  return { count: t.length, pallets: sum("pallets"), cost: sum("cost") };
}
export function normalizeJob(j) {
  const f = j.freight || {};
  let trucks = freightTrucks(f);
  if (trucks.length === 0) trucks = [newTruck()];
  return { ...j, freight: { on: !!f.on, trucks, note: f.note || "" } };
}

export function blankSections() {
  return {
    prep: { on: false, type: "amazon_walmart", units: "", pallets: "" },
    cross: { on: false, pallets: "", items: "", destination: "", note: "" },
    sanit: { on: false, units: "", note: "" },
    storage: { on: false, pallets: "", items: "", startDate: today(), note: "" },
    freight: { on: false, trucks: [newTruck()], note: "" },
    labor: { on: false, boxes: "", otherDesc: "", otherHours: "", otherCost: "" },
  };
}
export function blankJob(clientId) {
  return {
    id: newId(), clientId, jobDate: today(), reference: "", ...blankSections(),
    notes: "", status: "in_progress", completedAt: null, createdAt: Date.now(),
    billingStatus: "unbilled", invoiceId: null, customerNote: "", requestNote: "", neededBy: "",
  };
}

const plural = (n, one, many) => `${fmtNum(n)} ${n === 1 ? one : (many || one + "s")}`;

/* Every service on a job, with its key numbers. Used in lists, history and emails,
   so whatever the team ticked when logging the job always shows up. */
export function jobServices(j) {
  const out = [];
  if (j.prep?.on) {
    const bits = [];
    if (num(j.prep.units) !== "") bits.push(plural(n0(j.prep.units), "unit"));
    if (num(j.prep.pallets) !== "") bits.push(plural(n0(j.prep.pallets), "pallet"));
    out.push({ key: "prep", label: `Prep · ${PREP_SHORT[j.prep.type] || "Prep"}`, detail: bits.join(", ") });
  }
  if (j.cross?.on) {
    const bits = [];
    if (num(j.cross.pallets) !== "") bits.push(plural(n0(j.cross.pallets), "pallet"));
    if (num(j.cross.items) !== "") bits.push(plural(n0(j.cross.items), "item"));
    if (j.cross.destination) bits.push("to " + j.cross.destination);
    out.push({ key: "cross", label: "Cross docking", detail: bits.join(", ") });
  }
  if (j.sanit?.on) out.push({ key: "sanit", label: "Sanitization", detail: num(j.sanit.units) !== "" ? plural(n0(j.sanit.units), "unit") : "" });
  if (j.storage?.on) {
    const bits = [];
    if (num(j.storage.pallets) !== "") bits.push(plural(n0(j.storage.pallets), "pallet"));
    if (num(j.storage.items) !== "") bits.push(plural(n0(j.storage.items), "item"));
    out.push({ key: "storage", label: "Storage", detail: bits.join(", ") });
  }
  if (j.freight?.on) {
    const t = freightTotals(j.freight);
    const bits = [];
    if (t.count) bits.push(plural(t.count, "truck"));
    if (t.pallets) bits.push(plural(t.pallets, "pallet"));
    out.push({ key: "freight", label: "Freight", detail: bits.join(", ") });
  }
  if (j.labor?.on) {
    const bits = [];
    if (num(j.labor.boxes) !== "") bits.push(plural(n0(j.labor.boxes), "box", "boxes") + " made");
    if (num(j.labor.otherHours) !== "") bits.push(n0(j.labor.otherHours) + " hrs");
    out.push({ key: "labor", label: "Labor", detail: bits.join(", ") });
  }
  return out;
}

/* volume numbers for charts */
export const jobUnits = (j) => (j.prep?.on ? n0(j.prep.units) : 0) + (j.sanit?.on ? n0(j.sanit.units) : 0);
export const jobPallets = (j) =>
  (j.prep?.on ? n0(j.prep.pallets) : 0) + (j.cross?.on ? n0(j.cross.pallets) : 0) +
  (j.storage?.on ? n0(j.storage.pallets) : 0) + (j.freight?.on ? freightTotals(j.freight).pallets : 0);

export const clientLabel = (c) => (c ? c.businessName || c.name || "Unnamed client" : "Unknown client");

/* ---- email + csv --------------------------------------------------------- */
export function buildEmail(j, cname) {
  const lines = [`Client: ${cname}`, `Job date: ${fmtDate(j.jobDate)}`, j.reference ? `Reference: ${j.reference}` : "", "", "Services & billable detail:"];
  if (j.prep.on) lines.push(`• Prep — ${PREP_LABEL[j.prep.type] || j.prep.type} — units: ${num(j.prep.units) || 0}, pallets used: ${num(j.prep.pallets) || 0}`);
  if (j.cross.on) lines.push(`• Cross dock — pallets: ${num(j.cross.pallets) || 0}, items: ${num(j.cross.items) || 0}, to: ${j.cross.destination || "—"}`);
  if (j.sanit.on) lines.push(`• Sanitization — units: ${num(j.sanit.units) || 0}`);
  if (j.storage.on) lines.push(`• Storage — pallets: ${num(j.storage.pallets) || 0}, items: ${num(j.storage.items) || 0}, since: ${fmtDate(j.storage.startDate)}`);
  if (j.freight.on) {
    const tr = freightTrucks(j.freight), tt = freightTotals(j.freight);
    lines.push(`• Freight — ${tt.count} truck${tt.count === 1 ? "" : "s"}, ${tt.pallets} pallets, total ${money(tt.cost)}`);
    tr.forEach((t, i) => lines.push(`    Truck ${i + 1}: FBA ${t.fba || "—"}, cost ${money(t.cost)}${num(t.pallets) !== "" ? `, ${t.pallets} pallets` : ""}`));
  }
  if (j.labor.on) lines.push(`• Labor — boxes made: ${num(j.labor.boxes) || 0}${j.labor.otherDesc ? `, other: ${j.labor.otherDesc}` : ""}${j.labor.otherHours ? ` (${j.labor.otherHours} hrs)` : ""}${j.labor.otherCost ? `, cost: ${money(j.labor.otherCost)}` : ""}`);
  if (j.notes) lines.push("", `Notes/problems: ${j.notes}`);
  lines.push("", `Open in the portal: ${window.location.origin}/#/jobs/${j.id}`);
  const subject = `Job completed — ${cname} — ${fmtDate(j.jobDate)}`;
  return { subject, body: lines.join("\n") };
}
export const mailtoLink = (to, subject, body) =>
  `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

function freightRow(j) {
  if (!j.freight?.on) return ["", "", "", "", ""];
  const tt = freightTotals(j.freight), tr = freightTrucks(j.freight);
  const detail = tr.map((x, i) => `T${i + 1} ${x.fba || "-"} ${money(x.cost)}${num(x.pallets) !== "" ? ` ${x.pallets}plt` : ""}`).join(" | ");
  return [tt.count, tt.pallets, tt.cost, tr.map((x) => x.fba).filter(Boolean).join("; "), detail];
}

export function exportCSV(jobs, clients, invoices = []) {
  const cmap = Object.fromEntries(clients.map((c) => [c.id, c]));
  const imap = Object.fromEntries(invoices.map((i) => [i.id, i]));
  const head = [
    "Job date", "Status", "Completed", "Billing", "Invoice #", "Business", "Contact", "Reference",
    "Prep type", "Units prepped", "Pallets used",
    "Cross-dock pallets", "Cross-dock items", "Cross-dock to",
    "Sanitized units", "Storage pallets", "Storage items", "Storage start",
    "Freight trucks", "Freight pallets", "Freight cost", "FBA numbers", "Freight detail",
    "Boxes made", "Other labor", "Labor hours", "Labor cost", "Notes",
  ];
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const rows = jobs.map((j) => {
    const c = cmap[j.clientId] || {};
    return [
      j.jobDate, STATUS[j.status]?.label || j.status, j.completedAt || "",
      j.billingStatus === "invoiced" ? "Invoiced" : "Not invoiced", imap[j.invoiceId]?.number || "",
      c.businessName || "", c.name || "", j.reference || "",
      j.prep.on ? PREP_LABEL[j.prep.type] : "", j.prep.on ? j.prep.units : "", j.prep.on ? j.prep.pallets : "",
      j.cross.on ? j.cross.pallets : "", j.cross.on ? j.cross.items : "", j.cross.on ? j.cross.destination : "",
      j.sanit.on ? j.sanit.units : "", j.storage.on ? j.storage.pallets : "", j.storage.on ? j.storage.items : "", j.storage.on ? j.storage.startDate : "",
      ...freightRow(j),
      j.labor.on ? j.labor.boxes : "", j.labor.on ? j.labor.otherDesc : "", j.labor.on ? j.labor.otherHours : "", j.labor.on ? j.labor.otherCost : "",
      j.notes || "",
    ].map(esc).join(",");
  });
  const csv = [head.map(esc).join(","), ...rows].join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `best3pl-jobs-${today()}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/* ---- tiny per-browser memory (e.g. when Billing was last opened) ---------- */
export function remember(key, value) { try { localStorage.setItem("b3pl_" + key, value); } catch {} }
export function recall(key) { try { return localStorage.getItem("b3pl_" + key); } catch { return null; } }

/* ---- appearance: follow the device, or force light / dark ------------------- */
export function getTheme() { const t = recall("theme"); return t === "light" || t === "dark" ? t : "auto"; }
export function applyTheme(t = getTheme()) {
  const root = document.documentElement;
  if (t === "light" || t === "dark") root.setAttribute("data-theme", t); else root.removeAttribute("data-theme");
  const dark = t === "dark" || (t === "auto" && window.matchMedia?.("(prefers-color-scheme: dark)").matches);
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", dark ? "#000000" : "#F2F2F7"));
}
export function setTheme(t) { remember("theme", t); applyTheme(t); }

/* ---- live updates -----------------------------------------------------------
   New messages and notifications arrive the moment they're saved. The database
   only sends a login the rows it is allowed to read. If live updates aren't
   switched on yet, nothing breaks: the regular refresh still picks things up. */
export function subscribeLive(userId, { onMessage, onNotification }) {
  let ch;
  try {
    ch = sb.channel("live-" + userId)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, (p) => { try { onMessage?.(messageFromRow(p.new)); } catch {} })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: "user_id=eq." + userId }, () => { try { onNotification?.(); } catch {} })
      .subscribe();
  } catch { return () => {}; }
  return () => { try { sb.removeChannel(ch); } catch {} };
}
export const addMessage = (list, m) => (list.some((x) => x.id === m.id) ? list : [...list, m]);
