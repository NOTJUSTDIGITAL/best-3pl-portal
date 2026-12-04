/* The client portal: what a customer sees after signing in. Everything here
   reads through the client-only database functions, so a customer can only
   ever load their own company's orders, deliveries, messages and invoices. */
import { useState, useEffect, useCallback } from "react";
import {
  Home, ClipboardList, Truck, FileText, MessageCircle, Bell, User, Plus, PackagePlus, LogOut, ChevronRight, Receipt,
} from "lucide-react";
import { LOGO } from "./logo.js";
import {
  sb, apiPost, fetchClientData, flushEmails, subscribeLive, addMessage, blankJob, normalizeJob, SECTIONS, isOpen, isRequest, STATUS,
  fmtDate, fmtShort, money, today, clientLabel,
} from "./data.js";
import { useRoute, go, Gate, PageHead, Empty, Field, StatusBadge, ServiceChips, Seg } from "./ui.jsx";
import { success, playIntro } from "./fx.js";
import { ServiceFields, ServiceDetail, Thread, NotificationsList, AppearancePicker, DeliveryModal, PasswordForm, deliveryLine } from "./shared.jsx";

/* ---- sign-up from an invite link --------------------------------------------- */
export function SignUp({ token, onSignedIn }) {
  const [state, setState] = useState("checking"); // checking | bad | form
  const [f, setF] = useState({ full_name: "", business_name: "", phone: "", email: "", address: "", password: "", again: "" });
  const [err, setErr] = useState("");
  const [bad, setBad] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    (async () => {
      const r = await apiPost("/api/invite", { action: "check", token });
      if (!r.ok) { setBad(r.error || "This sign-up link isn't valid."); setState("bad"); return; }
      setF((x) => ({ ...x, business_name: r.businessName || "" }));
      setState("form");
    })();
  }, [token]);
  const set = (k, v) => { setF({ ...f, [k]: v }); setErr(""); };
  const submit = async () => {
    if (busy) return;
    if (!f.full_name.trim() || !f.business_name.trim()) { setErr("Add your name and business name."); return; }
    if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) { setErr("Enter your business email."); return; }
    if (!f.address.trim()) { setErr("Add your business address. It's used for billing."); return; }
    if (f.password.length < 8) { setErr("Use a password of at least 8 characters."); return; }
    if (f.password !== f.again) { setErr("Those two passwords don't match."); return; }
    setBusy(true); setErr("");
    const r = await apiPost("/api/invite", { action: "accept", token, ...f, again: undefined });
    if (!r.ok) { setBusy(false); setErr(r.error || "Couldn't create your account."); return; }
    const { data, error } = await sb.auth.signInWithPassword({ email: f.email.trim().toLowerCase(), password: f.password });
    if (error || !data?.user) { setBusy(false); go("/"); window.location.reload(); return; }
    go("/"); playIntro();
    await onSignedIn(data.user);
  };
  if (state === "checking") return <Gate><p style={{ textAlign: "center" }}>Checking your link…</p></Gate>;
  if (state === "bad") return (
    <Gate title="This link has expired">
      <p>{bad}</p>
      <a href="#/" className="btn ghost" onClick={() => setTimeout(() => window.location.reload(), 0)}>Go to sign in</a>
    </Gate>
  );
  return (
    <Gate title="Create your account">
      <p>Set up your Best 3PL client account to request jobs, send delivery alerts and follow your orders.</p>
      <div className="stack" style={{ gap: 12 }}>
        <Field label="Your name"><input className="input" autoFocus autoComplete="name" value={f.full_name} onChange={(e) => set("full_name", e.target.value)} /></Field>
        <Field label="Business name"><input className="input" autoComplete="organization" value={f.business_name} onChange={(e) => set("business_name", e.target.value)} /></Field>
        <Field label="Phone"><input className="input" type="tel" autoComplete="tel" value={f.phone} onChange={(e) => set("phone", e.target.value)} /></Field>
        <Field label="Business email" hint="You'll sign in with this, and updates are sent here."><input className="input" type="email" autoComplete="email" value={f.email} onChange={(e) => set("email", e.target.value)} /></Field>
        <Field label="Business address (for billing)"><textarea className="input" autoComplete="street-address" value={f.address} onChange={(e) => set("address", e.target.value)} style={{ minHeight: 64 }} placeholder="Street, city, state, ZIP" /></Field>
        <Field label="Choose a password"><input className="input" type="password" autoComplete="new-password" value={f.password} onChange={(e) => set("password", e.target.value)} placeholder="At least 8 characters" /></Field>
        <Field label="Password again"><input className="input" type="password" autoComplete="new-password" value={f.again} onChange={(e) => set("again", e.target.value)} onKeyDown={(e) => e.key === "Enter" && submit()} /></Field>
      </div>
      {err && <div className="note red" style={{ marginTop: 12 }}>{err}</div>}
      <button className="btn primary" style={{ width: "100%", justifyContent: "center", marginTop: 18 }} disabled={busy} onClick={submit}>{busy ? "Creating your account…" : "Create account"}</button>
    </Gate>
  );
}

/* ---- the portal --------------------------------------------------------------- */
export function ClientApp({ me, setMe, signOut }) {
  const [d, setD] = useState(null);
  const [loadErr, setLoadErr] = useState(false);
  const route = useRoute();
  const refresh = useCallback(async () => {
    try { setD(await fetchClientData()); setLoadErr(false); } catch { setLoadErr(true); }
  }, []);
  useEffect(() => {
    refresh(); flushEmails();
    const tick = () => { if (document.visibilityState === "visible") refresh(); };
    const timer = setInterval(tick, 60000);
    window.addEventListener("focus", tick);
    return () => { clearInterval(timer); window.removeEventListener("focus", tick); };
  }, [refresh]);

  useEffect(() => subscribeLive(me.id, {
    onMessage: (m) => setD((prev) => (prev ? { ...prev, messages: addMessage(prev.messages, m) } : prev)),
    onNotification: refresh,
  }), [me.id, refresh]);

  const [p0, p1] = route;
  const unread = d ? d.notifications.filter((n) => !n.read_at).length : 0;
  const tabs = [
    ["", "#/", Home, "Home"], ["orders", "#/orders", ClipboardList, "Orders"], ["deliveries", "#/deliveries", Truck, "Deliveries"],
    ["messages", "#/messages", MessageCircle, "Messages"], ["invoices", "#/invoices", FileText, "Invoices"],
  ];
  const cur = p0 === "request" ? "orders" : (p0 || "");
  const ctx = d && { ...d, me, setMe, signOut, refresh };

  let page;
  if (!d) page = loadErr ? <Empty>Couldn't load your account. Check your connection, then reload the page.</Empty> : <div className="muted" style={{ padding: 40, textAlign: "center" }}>Loading…</div>;
  else if (!p0) page = <ClientHome ctx={ctx} />;
  else if (p0 === "orders" && p1) page = <OrderDetail ctx={ctx} job={d.jobs.find((j) => j.id === p1)} />;
  else if (p0 === "orders") page = <Orders ctx={ctx} />;
  else if (p0 === "request") page = <RequestForm ctx={ctx} />;
  else if (p0 === "deliveries") page = <Deliveries ctx={ctx} />;
  else if (p0 === "messages") page = <Messages ctx={ctx} />;
  else if (p0 === "invoices") page = <Invoices ctx={ctx} />;
  else if (p0 === "inbox") page = <div><PageHead title="Notifications" sub="Updates are also sent to your email." /><NotificationsList notifications={d.notifications} onChanged={refresh} /></div>;
  else if (p0 === "account") page = <Account ctx={ctx} />;
  else page = <Empty>That page isn't available. <a href="#/">Go home</a></Empty>;

  return (
    <div className="client">
      <header className="client-top"><div className="in">
        <a href="#/" className="brand"><img src={LOGO} alt="" /><div><b>Best 3PL</b>{d?.company.businessName && <small>{d.company.businessName}</small>}</div></a>
        <nav aria-label="Main">
          {tabs.map(([key, href, Icon, label]) => <a key={key} href={href} className={cur === key ? "on" : ""}>{label}</a>)}
        </nav>
        <a href="#/inbox" className="bell" aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}><Bell size={18} />{unread > 0 && <span className="count">{unread}</span>}</a>
        <a href="#/account" className="bell" aria-label="Your account"><User size={18} /></a>
      </div></header>
      {loadErr && d && <div className="banner warn">Couldn't refresh just now. You may be looking at older information.</div>}
      <main className="page" key={p0 + (p1 || "")}>{page}</main>
      <nav className="tabbar" aria-label="Main">
        {tabs.filter(([k]) => k !== "deliveries").map(([key, href, Icon, label]) => (
          <a key={key} href={href} className={cur === key ? "on" : ""}><Icon size={22} />{label}</a>
        ))}
        <a href="#/account" className={cur === "account" ? "on" : ""}><User size={22} />Account</a>
      </nav>
    </div>
  );
}

const STEP = { requested: 1, accepted: 2, in_progress: 3, on_hold: 3, completed: 4, declined: 0 };
function StatusSteps({ status }) {
  if (status === "declined") return null;
  const n = STEP[status] || 1;
  const names = ["Requested", "Accepted", "In progress", "Completed"];
  return (
    <div aria-label={`Step ${n} of 4: ${STATUS[status]?.client}`}>
      <div className={"steps" + (status === "on_hold" ? " hold" : "")}>{names.map((_, i) => <i key={i} className={i < n ? "on" : ""} />)}</div>
      <div className="steps-l">{names.map((x, i) => (i === n - 1 ? <b key={x}>{status === "on_hold" ? "On hold" : x}</b> : <span key={x} className="hide-sm">{x}</span>))}</div>
    </div>
  );
}

function OrderCard({ job }) {
  return (
    <a href={`#/orders/${job.id}`} className="card" style={{ display: "block", textDecoration: "none", color: "inherit" }}>
      <div className="row" style={{ justifyContent: "space-between", flexWrap: "nowrap", alignItems: "flex-start" }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 600, fontSize: 16.5 }}>{job.reference || "Job from " + fmtDate(job.jobDate)}</div>
          <div className="small muted" style={{ marginTop: 2 }}>{isRequest(job) ? "Requested" : "Started"} {fmtDate(job.jobDate)}{job.neededBy && ` · needed by ${fmtShort(job.neededBy)}`}</div>
        </div>
        <StatusBadge status={job.status} forClient />
      </div>
      <div style={{ marginTop: 10 }}><ServiceChips job={job} empty="No services listed yet" /></div>
      <StatusSteps status={job.status} />
      {job.customerNote && <div className="quote" style={{ marginTop: 12 }}><small>Note from Best 3PL</small>{job.customerNote}</div>}
    </a>
  );
}

function ClientHome({ ctx }) {
  const { me, jobs, deliveries, company } = ctx;
  const [alerting, setAlerting] = useState(false);
  const active = jobs.filter((j) => isOpen(j) || isRequest(j));
  const expected = deliveries.filter((x) => x.status === "expected").sort((a, b) => ((a.expectedDate || "") < (b.expectedDate || "") ? -1 : 1));
  const first = (me.full_name || "").split(" ")[0];
  return (
    <div className="stack" style={{ gap: 20 }}>
      <PageHead title={first ? `Hi, ${first}` : "Welcome"} sub={company.businessName} />
      <div className="actions2">
        <a href="#/request" className="act"><span className="ic"><Plus size={22} /></span><span><b>Request a Job</b><span>Tell us what you need done</span></span></a>
        <button className="act alt" onClick={() => setAlerting(true)}><span className="ic"><PackagePlus size={22} /></span><span><b>Send a Delivery Alert</b><span>Let the warehouse know what's coming</span></span></button>
      </div>

      <div>
        <div className="section-t">In the warehouse now</div>
        {active.length === 0 ? <Empty>Nothing open right now. Request a job to get started.</Empty> : (
          <div className="stack" style={{ gap: 12 }}>{active.map((j) => <OrderCard key={j.id} job={j} />)}</div>
        )}
      </div>

      {expected.length > 0 && (
        <div>
          <div className="section-t">Deliveries on the way</div>
          <div className="card flush"><div className="rows">
            {expected.map((x) => (
              <a key={x.id} href="#/deliveries" className="rowlink">
                <div className="main-c"><div className="t">{x.expectedDate ? "Expected " + fmtDate(x.expectedDate) : "Date not set"}</div><div className="s">{deliveryLine(x)}</div></div>
                <ChevronRight size={16} className="muted" />
              </a>
            ))}
          </div></div>
        </div>
      )}
      {alerting && <DeliveryModal clientId={company.id} jobs={jobs} onClose={() => setAlerting(false)} onSaved={ctx.refresh} />}
    </div>
  );
}

function Orders({ ctx }) {
  const { jobs } = ctx;
  const [f, setF] = useState("open");
  const list = jobs.filter((j) => f === "all" || (f === "open" ? (isOpen(j) || isRequest(j)) : (j.status === "completed" || j.status === "declined")));
  return (
    <div>
      <PageHead title="Orders" actions={<a href="#/request" className="btn primary"><Plus size={16} /> Request a Job</a>} />
      <div className="toolbar"><Seg value={f} onChange={setF} options={[["open", "Open"], ["done", "Completed"], ["all", "All"]]} /></div>
      {list.length === 0 ? <Empty>{f === "open" ? "No open orders." : "Nothing here yet."}</Empty> : (
        <div className="card flush"><div className="rows">
          {list.map((j) => (
            <a key={j.id} href={`#/orders/${j.id}`} className="rowlink">
              <div className="main-c">
                <div className="t">{j.reference || "Job from " + fmtDate(j.jobDate)}</div>
                <div className="s">{fmtDate(j.jobDate)}{j.status === "completed" && j.completedAt && ` · completed ${fmtShort(j.completedAt)}`}</div>
                <div style={{ marginTop: 6 }}><ServiceChips job={j} empty="No services listed yet" /></div>
              </div>
              <StatusBadge status={j.status} forClient />
            </a>
          ))}
        </div></div>
      )}
    </div>
  );
}

function OrderDetail({ ctx, job }) {
  const { company, messages, deliveries, invoices, jobs } = ctx;
  const [alerting, setAlerting] = useState(false);
  if (!job) return <Empty>That order wasn't found. <a href="#/orders">See your orders</a></Empty>;
  const mine = deliveries.filter((x) => x.jobId === job.id);
  const invoice = invoices.find((i) => i.id === job.invoiceId);
  const hasServices = SECTIONS.some((k) => job[k]?.on);
  return (
    <div>
      <PageHead crumbs={[{ label: "Orders", href: "#/orders" }, { label: job.reference || fmtDate(job.jobDate) }]}
        title={job.reference || "Job from " + fmtDate(job.jobDate)}
        sub={`${isRequest(job) ? "Requested" : "Started"} ${fmtDate(job.jobDate)}${job.neededBy ? " · needed by " + fmtDate(job.neededBy) : ""}`} />
      <div className="stack">
        <div className="card">
          <div className="card-h" style={{ marginBottom: 4 }}><h2>Status</h2><StatusBadge status={job.status} forClient /></div>
          <div className="small muted">
            {job.status === "requested" && "We've got your request. You'll hear back once the team reviews it."}
            {job.status === "accepted" && "Accepted. Work starts once your inventory arrives or the team is ready."}
            {job.status === "in_progress" && "The warehouse team is working on this now."}
            {job.status === "on_hold" && "This job is paused. See the note from the team below."}
            {job.status === "completed" && `Completed${job.completedAt ? " on " + fmtDate(job.completedAt) : ""}.`}
            {job.status === "declined" && "The team couldn't take this request. See their note, or send a message."}
          </div>
          <StatusSteps status={job.status} />
          {job.customerNote && <div className="quote" style={{ marginTop: 14 }}><small>Note from Best 3PL</small>{job.customerNote}</div>}
        </div>

        <div className="card">
          <div className="card-h"><h2>What's on this job</h2></div>
          {hasServices ? <ServiceDetail job={job} hideCosts /> : <div className="small muted">No services listed yet.</div>}
          {job.requestNote && <div className="quote" style={{ marginTop: 14 }}><small>Your request note</small>{job.requestNote}</div>}
        </div>

        {invoice && (
          <div className="card">
            <div className="card-h"><h2>Invoice</h2><span className="badge blue"><Receipt size={12} />Invoiced</span></div>
            <div className="kv" style={{ gridTemplateColumns: "1fr" }}>
              <div><span>Invoice #</span><b>{invoice.number || "—"}</b></div>
              <div><span>Date</span><b>{fmtDate(invoice.date)}</b></div>
              <div><span>Amount</span><b>{money(invoice.amount)}</b></div>
            </div>
            {invoice.filePath && <button className="btn ghost sm" style={{ marginTop: 12 }} onClick={() => openInvoice(invoice)}><FileText size={14} /> Open Invoice PDF</button>}
          </div>
        )}

        {job.status !== "completed" && job.status !== "declined" && (
          <div className="card">
            <div className="card-h"><div><h2>Deliveries for this job</h2></div><button className="btn ghost sm" onClick={() => setAlerting(true)}><Plus size={14} /> Delivery Alert</button></div>
            {mine.length === 0 ? <div className="small muted">None yet. Send an alert when inventory for this job is on the way.</div> : (
              <div className="stack" style={{ gap: 8 }}>{mine.map((x) => <DeliveryRow key={x.id} x={x} />)}</div>
            )}
          </div>
        )}

        <div className="card">
          <div className="card-h"><div><h2>Messages</h2><div className="sub">Ask the team about this job</div></div></div>
          <Thread messages={messages} clientId={company.id} jobId={job.id} clientName={company.businessName} onSent={ctx.refresh} emptyText="No messages on this job yet." />
        </div>
      </div>
      {alerting && <DeliveryModal clientId={company.id} jobs={jobs} defaultJobId={job.id} onClose={() => setAlerting(false)} onSaved={ctx.refresh} />}
    </div>
  );
}

function DeliveryRow({ x }) {
  return (
    <div className="row" style={{ justifyContent: "space-between", flexWrap: "nowrap" }}>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontWeight: 600 }}>{x.status === "received" ? "Received" + (x.receivedAt ? " " + fmtDate(x.receivedAt.slice(0, 10)) : "") : x.expectedDate ? "Expected " + fmtDate(x.expectedDate) : "Date not set"}</div>
        <div className="small muted">{deliveryLine(x)}</div>
        {x.notes && <div className="small muted">{x.notes}</div>}
      </div>
      <span className={"badge " + (x.status === "received" ? "green" : x.status === "cancelled" ? "gray" : "amber")}>{x.status === "received" ? "Received" : x.status === "cancelled" ? "Cancelled" : "On the way"}</span>
    </div>
  );
}

function RequestForm({ ctx }) {
  const [j, setJ] = useState(() => normalizeJob({ ...blankJob(ctx.company.id), jobDate: today() }));
  const [note, setNote] = useState("");
  const [needed, setNeeded] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const any = SECTIONS.some((k) => j[k].on) || note.trim();
  const submit = async () => {
    if (busy || !any) return;
    setBusy(true); setErr("");
    const details = Object.fromEntries(SECTIONS.map((k) => [k, j[k]]));
    const { data, error } = await sb.rpc("client_request_job", { p_reference: j.reference || "", p_needed_by: needed || null, p_details: details, p_note: note.trim() });
    setBusy(false);
    if (error) { setErr("Couldn't send your request — " + error.message); return; }
    success("Request sent"); flushEmails(); await ctx.refresh(); go(`/orders/${data}`);
  };
  return (
    <div style={{ maxWidth: 760 }}>
      <PageHead crumbs={[{ label: "Orders", href: "#/orders" }, { label: "New request" }]} title="Request a Job" sub="Switch on what you need. The team reviews every request and will confirm." />
      <div className="card">
        <div className="fields">
          <Field label="Your reference (optional)"><input className="input" value={j.reference} maxLength={200} onChange={(e) => setJ({ ...j, reference: e.target.value })} placeholder="PO #, shipment name…" /></Field>
          <Field label="Needed by (optional)"><input className="input" type="date" value={needed} min={today()} onChange={(e) => setNeeded(e.target.value)} /></Field>
        </div>
      </div>
      <div className="section-t" style={{ marginTop: 22 }}>What do you need?</div>
      <ServiceFields j={j} setJ={setJ} hideCosts />
      <div className="card" style={{ marginTop: 14 }}>
        <Field label="Anything else we should know?"><textarea className="input" value={note} maxLength={4000} onChange={(e) => setNote(e.target.value)} placeholder="Special instructions, SKUs, timing…" /></Field>
      </div>
      {err && <div className="note red" style={{ marginTop: 12 }}>{err}</div>}
      <div className="savebar">
        <a href="#/orders" className="btn ghost">Cancel</a>
        <button className="btn primary" disabled={!any || busy} onClick={submit}>{busy ? "Sending…" : "Send Request"}</button>
      </div>
    </div>
  );
}

function Deliveries({ ctx }) {
  const { deliveries, company, jobs } = ctx;
  const [alerting, setAlerting] = useState(false);
  const list = [...deliveries].sort((a, b) => ((a.createdAt || "") < (b.createdAt || "") ? 1 : -1));
  return (
    <div>
      <PageHead title="Deliveries" sub="Inventory you've told us is on the way." actions={<button className="btn primary" onClick={() => setAlerting(true)}><Plus size={16} /> Delivery Alert</button>} />
      {list.length === 0 ? <Empty>No delivery alerts yet.</Empty> : (
        <div className="card"><div className="stack" style={{ gap: 14 }}>{list.map((x) => <DeliveryRow key={x.id} x={x} />)}</div></div>
      )}
      {alerting && <DeliveryModal clientId={company.id} jobs={jobs} onClose={() => setAlerting(false)} onSaved={ctx.refresh} />}
    </div>
  );
}

function Messages({ ctx }) {
  return (
    <div style={{ maxWidth: 720 }}>
      <PageHead title="Messages" sub="Your conversation with the Best 3PL team." />
      <div className="card"><Thread messages={ctx.messages} clientId={ctx.company.id} clientName={ctx.company.businessName} onSent={ctx.refresh} emptyText="No messages yet. Say hello, or ask a question." /></div>
    </div>
  );
}

async function openInvoice(inv) {
  const w = window.open("", "_blank");
  const { data } = await sb.storage.from("invoices").createSignedUrl(inv.filePath, 300);
  if (!data?.signedUrl) { w?.close(); return; }
  if (w) w.location = data.signedUrl; else window.location.href = data.signedUrl;
}

function Invoices({ ctx }) {
  const { invoices, jobs } = ctx;
  return (
    <div>
      <PageHead title="Invoices" sub="Copies of what you've been billed. Payment is handled through QuickBooks." />
      {invoices.length === 0 ? <Empty>No invoices yet.</Empty> : (
        <div className="card flush"><div className="tbl-wrap">
          <table className="tbl cards">
            <thead><tr><th>Invoice #</th><th>Date</th><th className="r">Jobs</th><th className="r">Amount</th><th></th></tr></thead>
            <tbody>
              {invoices.map((i) => (
                <tr key={i.id}>
                  <td className="strong">{i.number || "—"}</td>
                  <td className="num">{fmtDate(i.date)}</td>
                  <td className="r num" data-l="Jobs">{jobs.filter((j) => j.invoiceId === i.id).length}</td>
                  <td className="r num" data-l="Amount">{money(i.amount)}</td>
                  <td className="r">{i.filePath ? <button className="btn ghost sm" onClick={() => openInvoice(i)}><FileText size={14} /> Open PDF</button> : <span className="small muted">No file yet</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div></div>
      )}
    </div>
  );
}

function Account({ ctx }) {
  const { me, setMe, company, signOut } = ctx;
  const [c, setC] = useState({ ...company, fullName: me.full_name || "" });
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [pwDone, setPwDone] = useState(false);
  const set = (k, v) => { setC({ ...c, [k]: v }); setMsg(""); };
  const save = async () => {
    if (busy) return;
    setBusy(true);
    const { error } = await sb.rpc("client_update_company", { p_business_name: c.businessName, p_contact_name: c.name, p_phone: c.phone, p_email: c.email, p_address: c.address });
    let e2 = null;
    if (!error && c.fullName.trim() !== (me.full_name || "")) {
      ({ error: e2 } = await sb.from("profiles").update({ full_name: c.fullName.trim() }).eq("id", me.id));
      if (!e2) setMe({ ...me, full_name: c.fullName.trim() });
    }
    setBusy(false);
    setMsg(error || e2 ? "Couldn't save — " + (error || e2).message : "Saved.");
    if (!error) ctx.refresh();
  };
  return (
    <div>
      <PageHead title="Account" sub={me.email} />
      <div className="grid g2" style={{ alignItems: "start" }}>
        <div className="card stack" style={{ gap: 12 }}>
          <div className="card-h" style={{ margin: 0 }}><div><h2>Business details</h2><div className="sub">Used for billing</div></div></div>
          <Field label="Your name"><input className="input" value={c.fullName} onChange={(e) => set("fullName", e.target.value)} /></Field>
          <Field label="Business name"><input className="input" value={c.businessName} onChange={(e) => set("businessName", e.target.value)} /></Field>
          <Field label="Billing contact"><input className="input" value={c.name} onChange={(e) => set("name", e.target.value)} /></Field>
          <div className="fields">
            <Field label="Phone"><input className="input" type="tel" value={c.phone} onChange={(e) => set("phone", e.target.value)} /></Field>
            <Field label="Billing email"><input className="input" type="email" value={c.email} onChange={(e) => set("email", e.target.value)} /></Field>
          </div>
          <Field label="Business address"><textarea className="input" value={c.address} onChange={(e) => set("address", e.target.value)} style={{ minHeight: 64 }} /></Field>
          <div className="row"><button className="btn primary" disabled={busy || !c.businessName.trim()} onClick={save}>{busy ? "Saving…" : "Save Changes"}</button>{msg && <span className="small muted">{msg}</span>}</div>
        </div>
        <div className="stack">
          <AppearancePicker />
          <div className="card">
            <div className="card-h"><h2>Change password</h2></div>
            {pwDone ? <div className="note green">Password changed.</div> : <PasswordForm me={me} onDone={() => setPwDone(true)} />}
          </div>
          <div><button className="btn ghost" onClick={signOut}><LogOut size={15} /> Sign Out</button></div>
        </div>
      </div>
    </div>
  );
}
