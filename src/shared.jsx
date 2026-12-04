/* Pieces used by both the team side and the client portal. */
import { useState, useEffect, useRef } from "react";
import { Package, Truck, Recycle, Warehouse, ArrowLeftRight, Hammer, Plus, Trash2, ArrowUp, Sun, Moon, MonitorSmartphone, BellOff } from "lucide-react";
import {
  sb, PREP_LABEL, PREP_SHORT, newTruck, freightTrucks, freightTotals, money, num, fmtNum, fmtDate, fmtShort, fmtWhen,
  today, getTheme, setTheme, flushEmails,
} from "./data.js";
import { go, Field, NumField, Modal, Seg, Empty } from "./ui.jsx";
import { success } from "./fx.js";

/* ---- the service sections of a job: form ------------------------------------
   hideCosts: the client's request form never asks for (or shows) costs. */
export function ServiceFields({ j, setJ, hideCosts }) {
  const setIn = (sec, k, v) => setJ({ ...j, [sec]: { ...j[sec], [k]: v } });
  const toggle = (sec) => setJ({ ...j, [sec]: { ...j[sec], on: !j[sec].on } });
  const setTruck = (i, k, v) => setJ({ ...j, freight: { ...j.freight, trucks: j.freight.trucks.map((t, ti) => (ti === i ? { ...t, [k]: v } : t)) } });
  const addTruck = () => setJ({ ...j, freight: { ...j.freight, trucks: [...j.freight.trucks, newTruck()] } });
  const removeTruck = (i) => setJ({ ...j, freight: { ...j.freight, trucks: j.freight.trucks.filter((_, ti) => ti !== i) } });
  return (
    <>
      <Svc icon={<Package size={18} />} title="Prep" subtitle={j.prep.on ? PREP_LABEL[j.prep.type] : "FNSKU / box labeling"} on={j.prep.on} onToggle={() => toggle("prep")}>
        <Field label="Prep type">
          <div className="choice">
            <button type="button" className={j.prep.type === "amazon_walmart" ? "on" : ""} onClick={() => setIn("prep", "type", "amazon_walmart")}><b>Amazon / Walmart</b><span className="muted small">FNSKU label + box labels</span></button>
            <button type="button" className={j.prep.type === "box_labels_only" ? "on" : ""} onClick={() => setIn("prep", "type", "box_labels_only")}><b>Box labels only</b><span className="muted small">No unit labeling</span></button>
          </div>
        </Field>
        <div className="fields">
          <NumField label={hideCosts ? "Units to prep" : "Units prepped"} value={j.prep.units} onChange={(v) => setIn("prep", "units", v)} />
          <NumField label={hideCosts ? "Pallets" : "Pallets used (this order)"} value={j.prep.pallets} onChange={(v) => setIn("prep", "pallets", v)} />
        </div>
      </Svc>

      <Svc icon={<ArrowLeftRight size={18} />} title="Cross docking" subtitle="Held, then forwarded — no prep" on={j.cross.on} onToggle={() => toggle("cross")}>
        <div className="fields">
          <NumField label="Pallets" value={j.cross.pallets} onChange={(v) => setIn("cross", "pallets", v)} />
          <NumField label="Items" value={j.cross.items} onChange={(v) => setIn("cross", "items", v)} />
        </div>
        <Field label={hideCosts ? "Forward to" : "Forwarded to"}><input className="input" value={j.cross.destination} onChange={(e) => setIn("cross", "destination", e.target.value)} placeholder="Destination" /></Field>
      </Svc>

      <Svc icon={<Recycle size={18} />} title="Sanitization" subtitle="Remove old labels, apply new" on={j.sanit.on} onToggle={() => toggle("sanit")}>
        <NumField label={hideCosts ? "Units to sanitize" : "Units sanitized"} value={j.sanit.units} onChange={(v) => setIn("sanit", "units", v)} />
      </Svc>

      <Svc icon={<Warehouse size={18} />} title="Storage" on={j.storage.on} onToggle={() => toggle("storage")}>
        <div className="fields">
          <NumField label={hideCosts ? "Pallets to store" : "Pallets stored"} value={j.storage.pallets} onChange={(v) => setIn("storage", "pallets", v)} />
          <NumField label={hideCosts ? "Items to store" : "Items stored"} value={j.storage.items} onChange={(v) => setIn("storage", "items", v)} />
          <Field label="Storage start date"><input className="input" type="date" value={j.storage.startDate} onChange={(e) => setIn("storage", "startDate", e.target.value)} /></Field>
        </div>
      </Svc>

      <Svc icon={<Truck size={18} />} title="Freight" subtitle={hideCosts ? "Outbound trucks, if you know them" : "One row per truck"} on={j.freight.on} onToggle={() => toggle("freight")}>
        {j.freight.trucks.map((t, i) => (
          <div key={t.id} className="subcard">
            <div className="row" style={{ justifyContent: "space-between", marginBottom: 8 }}>
              <span className="mono" style={{ fontSize: 12, fontWeight: 700, color: "var(--brand-dark)" }}>TRUCK {i + 1}</span>
              {j.freight.trucks.length > 1 && <button type="button" onClick={() => removeTruck(i)} className="link red"><Trash2 size={13} /> Remove</button>}
            </div>
            <div className="fields">
              <Field label="FBA number"><input className="input mono" value={t.fba} onChange={(e) => setTruck(i, "fba", e.target.value)} placeholder="FBA15ABC…" /></Field>
              {!hideCosts && <NumField label="Cost ($)" value={t.cost} onChange={(v) => setTruck(i, "cost", v)} money />}
              <NumField label="Pallets" value={t.pallets} onChange={(v) => setTruck(i, "pallets", v)} />
            </div>
          </div>
        ))}
        <div><button type="button" onClick={addTruck} className="btn ghost sm"><Plus size={14} /> Add truck</button></div>
        {!hideCosts && j.freight.trucks.length > 1 && <div className="mono small muted">{freightTotals(j.freight).count} trucks · {freightTotals(j.freight).pallets} pallets · total {money(freightTotals(j.freight).cost)}</div>}
      </Svc>

      <Svc icon={<Hammer size={18} />} title="Labor" subtitle={hideCosts ? "Box making or other work" : "Box making + any other 3PL labor"} on={j.labor.on} onToggle={() => toggle("labor")}>
        <NumField label={hideCosts ? "Boxes to make" : "Boxes made"} value={j.labor.boxes} onChange={(v) => setIn("labor", "boxes", v)} />
        <Field label="Other labor — description"><input className="input" value={j.labor.otherDesc} onChange={(e) => setIn("labor", "otherDesc", e.target.value)} placeholder="Describe the work" /></Field>
        {!hideCosts && (
          <div className="fields">
            <NumField label="Hours" value={j.labor.otherHours} onChange={(v) => setIn("labor", "otherHours", v)} />
            <NumField label="Labor cost ($)" value={j.labor.otherCost} onChange={(v) => setIn("labor", "otherCost", v)} money />
          </div>
        )}
      </Svc>
    </>
  );
}

function Svc({ icon, title, subtitle, on, onToggle, children }) {
  return (
    <div className={"svc" + (on ? " on" : "")}>
      <button type="button" className="svc-h" onClick={onToggle} aria-expanded={on}>
        <span className="ic">{icon}</span>
        <span style={{ flex: 1 }}><b>{title}</b>{subtitle && <small>{subtitle}</small>}</span>
        <span className="switch" />
      </button>
      {on && <div className="svc-b">{children}</div>}
    </div>
  );
}

/* ---- the service sections of a job: read-only -------------------------------- */
export function ServiceDetail({ job, hideCosts }) {
  const has = (v) => v !== "" && v != null;
  const showCost = (v) => !hideCosts || has(v); // a cost only reaches a client if Settings shares it
  return (
    <>
      {job.prep.on && <SvcBlock icon={<Package size={16} />} title="Prep" tag={PREP_LABEL[job.prep.type]} rows={[["Prep type", PREP_SHORT[job.prep.type]], ["Units", num(job.prep.units)], ["Pallets", num(job.prep.pallets)]]} />}
      {job.cross.on && <SvcBlock icon={<ArrowLeftRight size={16} />} title="Cross docking" rows={[["Pallets", num(job.cross.pallets)], ["Items", num(job.cross.items)], ["Forwarded to", job.cross.destination]]} />}
      {job.sanit.on && <SvcBlock icon={<Recycle size={16} />} title="Sanitization" rows={[["Units", num(job.sanit.units)]]} />}
      {job.storage.on && <SvcBlock icon={<Warehouse size={16} />} title="Storage" rows={[["Pallets", num(job.storage.pallets)], ["Items", num(job.storage.items)], ["Start date", job.storage.startDate ? fmtDate(job.storage.startDate) : ""]]} />}
      {job.freight.on && <FreightBlock freight={job.freight} hideCosts={hideCosts && !freightTrucks(job.freight).some((t) => has(t.cost))} />}
      {job.labor.on && <SvcBlock icon={<Hammer size={16} />} title="Labor" rows={[["Boxes made", num(job.labor.boxes)], ["Other labor", job.labor.otherDesc], ["Hours", num(job.labor.otherHours)], ["Labor cost", has(job.labor.otherCost) && showCost(job.labor.otherCost) ? money(job.labor.otherCost) : ""]]} />}
    </>
  );
}
function SvcBlock({ icon, title, tag, rows }) {
  const shown = rows.filter(([, v]) => v !== "" && v != null);
  return (
    <div className="svc-block">
      <h3><span style={{ color: "var(--brand-dark)" }}>{icon}</span>{title}{tag && <span className="chip" style={{ marginLeft: 4 }}>{tag}</span>}</h3>
      {shown.length === 0 ? <div className="small muted">Included — no quantities entered.</div> : (
        <div className="kv">{shown.map(([k, v]) => <div key={k}><span>{k}</span><b>{typeof v === "number" ? fmtNum(v) : v}</b></div>)}</div>
      )}
    </div>
  );
}
function FreightBlock({ freight, hideCosts }) {
  const trucks = freightTrucks(freight).filter((t) => t.fba || t.cost || t.pallets);
  const t = freightTotals(freight);
  return (
    <div className="svc-block">
      <h3><span style={{ color: "var(--brand-dark)" }}><Truck size={16} /></span>Freight<span className="small muted" style={{ fontWeight: 400, marginLeft: "auto" }}>{t.count} truck{t.count === 1 ? "" : "s"} · {fmtNum(t.pallets)} pallets{!hideCosts && <> · {money(t.cost)}</>}</span></h3>
      {trucks.length === 0 ? <div className="small muted">Included — no trucks entered.</div> : (
        <table className="tbl" style={{ fontSize: 13.5 }}>
          <thead><tr><th style={{ paddingLeft: 0 }}>#</th><th>FBA number</th><th className="r">Pallets</th>{!hideCosts && <th className="r" style={{ paddingRight: 0 }}>Cost</th>}</tr></thead>
          <tbody>{trucks.map((x, i) => <tr key={x.id || i}><td className="mono" style={{ paddingLeft: 0 }}>{i + 1}</td><td className="mono">{x.fba || "—"}</td><td className="r num">{num(x.pallets) === "" ? "—" : x.pallets}</td>{!hideCosts && <td className="r num" style={{ paddingRight: 0 }}>{money(x.cost)}</td>}</tr>)}</tbody>
        </table>
      )}
    </div>
  );
}

/* ---- a conversation between the client and the team -------------------------- */
export function Thread({ messages, clientId, jobId = null, meIsTeam, onSent, emptyText, clientName }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const box = useRef(null);
  const list = messages
    .filter((m) => m.clientId === clientId && (jobId ? m.jobId === jobId : true))
    .sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));
  useEffect(() => { if (box.current) box.current.scrollTop = box.current.scrollHeight; }, [list.length]);
  const send = async () => {
    const body = text.trim();
    if (!body || busy) return;
    setBusy(true); setErr("");
    const { error } = await sb.from("messages").insert({ client_id: clientId, job_id: jobId, body });
    setBusy(false);
    if (error) { setErr("Couldn't send — " + error.message); return; }
    setText(""); flushEmails(); onSent?.();
  };
  return (
    <div>
      {list.length === 0 ? <div className="small muted">{emptyText || "No messages yet."}</div> : (
        <div className="chat" ref={box}>
          {list.map((m) => {
            const mine = m.fromTeam === !!meIsTeam;
            return (
              <div key={m.id} className={"msg" + (mine ? " me" : "")}>
                <div className="b">{m.body}</div>
                <div className="m"><b>{m.senderName || (m.fromTeam ? "Team" : "Customer")}</b> | {m.fromTeam ? "Best 3PL" : (clientName || "Customer")}{!jobId && m.jobId && " · on a job"} · {fmtWhen(m.createdAt)}</div>
              </div>
            );
          })}
        </div>
      )}
      <div className="composer">
        <textarea className="input" value={text} maxLength={4000} placeholder={meIsTeam ? "Message the customer" : "Message the Best 3PL team"} aria-label="Message"
          onChange={(e) => { setText(e.target.value); setErr(""); }}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && window.innerWidth > 860) { e.preventDefault(); send(); } }} />
        <button className="send" onClick={send} disabled={!text.trim() || busy} aria-label="Send"><ArrowUp size={20} /></button>
      </div>
      {err && <div className="note red" style={{ marginTop: 8 }}>{err}</div>}
    </div>
  );
}

/* ---- notifications ----------------------------------------------------------- */
export function NotificationsList({ notifications, onChanged }) {
  const unread = notifications.filter((n) => !n.read_at);
  const open = async (n) => {
    if (!n.read_at) { await sb.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", n.id); onChanged?.(); }
    if (n.link) go(n.link);
  };
  const markAll = async () => {
    await sb.from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
    onChanged?.();
  };
  if (!notifications.length) return <Empty><BellOff size={22} style={{ display: "block", margin: "0 auto 8px" }} />Nothing yet. Updates will show up here, and by email.</Empty>;
  return (
    <div>
      {unread.length > 0 && <div className="row" style={{ justifyContent: "flex-end", marginBottom: 10 }}><button className="link" onClick={markAll}>Mark all as read</button></div>}
      <div className="card flush"><div className="rows">
        {notifications.map((n) => (
          <button key={n.id} className="rowlink notif" onClick={() => open(n)}>
            <span className={"u" + (n.read_at ? " read" : "")} aria-label={n.read_at ? "" : "Unread"} />
            <span className="main-c">
              <span className="t" style={{ display: "block", fontWeight: n.read_at ? 500 : 600 }}>{n.title}</span>
              {n.body && <span className="s" style={{ display: "block" }}>{n.body.length > 160 ? n.body.slice(0, 160) + "…" : n.body}</span>}
            </span>
            <span className="small muted" style={{ whiteSpace: "nowrap" }}>{fmtWhen(n.created_at)}</span>
          </button>
        ))}
      </div></div>
    </div>
  );
}

/* ---- appearance -------------------------------------------------------------- */
export function AppearancePicker() {
  const [t, setT] = useState(getTheme);
  const pick = (v) => { setT(v); setTheme(v); };
  return (
    <div className="card">
      <div className="card-h"><div><h2>Appearance</h2><div className="sub">Automatic follows this device's light or dark setting</div></div></div>
      <Seg value={t} onChange={pick} options={[["auto", <span className="row" style={{ gap: 6 }}><MonitorSmartphone size={15} /> Automatic</span>], ["light", <span className="row" style={{ gap: 6 }}><Sun size={15} /> Light</span>], ["dark", <span className="row" style={{ gap: 6 }}><Moon size={15} /> Dark</span>]]} />
    </div>
  );
}

/* ---- delivery alerts --------------------------------------------------------- */
export function DeliveryModal({ clientId, jobs, clients, defaultJobId, onClose, onSaved }) {
  const [d, setD] = useState({ clientId: clientId || "", jobId: defaultJobId || "", expectedDate: today(), carrier: "", tracking: "", pallets: "", cartons: "", notes: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const set = (k, v) => setD({ ...d, [k]: v });
  const jobChoices = jobs.filter((j) => j.clientId === d.clientId && j.status !== "completed" && j.status !== "declined");
  const save = async () => {
    if (busy || !d.clientId) return;
    setBusy(true); setErr("");
    const int = (v) => (v === "" || v == null || isNaN(Number(v)) ? null : Math.max(0, Math.round(Number(v))));
    const { error } = await sb.from("deliveries").insert({
      client_id: d.clientId, job_id: d.jobId || null, expected_date: d.expectedDate || null, carrier: d.carrier.trim(),
      tracking: d.tracking.trim(), pallets: int(d.pallets), cartons: int(d.cartons), notes: d.notes.trim(),
    });
    setBusy(false);
    if (error) { setErr("Couldn't save — " + error.message); return; }
    success(clients ? "Delivery added" : "Alert sent", false); flushEmails(); onSaved?.(); onClose();
  };
  return (
    <Modal onClose={onClose} title={clients ? "Add a delivery" : "Send a delivery alert"}>
      {!clients && <div className="small muted">Tell the warehouse what's on the way so they're ready for it.</div>}
      {clients && (
        <Field label="Client">
          <select className="input" value={d.clientId} onChange={(e) => setD({ ...d, clientId: e.target.value, jobId: "" })}>
            <option value="">Select client…</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.businessName || c.name}</option>)}
          </select>
        </Field>
      )}
      <div className="fields">
        <Field label="Expected date"><input className="input" type="date" value={d.expectedDate} onChange={(e) => set("expectedDate", e.target.value)} /></Field>
        <Field label="Carrier"><input className="input" value={d.carrier} onChange={(e) => set("carrier", e.target.value)} placeholder="UPS, FedEx, freight line…" maxLength={200} /></Field>
      </div>
      <Field label="Tracking or PRO number"><input className="input mono" value={d.tracking} onChange={(e) => set("tracking", e.target.value)} maxLength={200} /></Field>
      <div className="fields">
        <NumField label="Pallets" value={d.pallets} onChange={(v) => set("pallets", v)} />
        <NumField label="Cartons" value={d.cartons} onChange={(v) => set("cartons", v)} />
      </div>
      {jobChoices.length > 0 && (
        <Field label="For which job? (optional)">
          <select className="input" value={d.jobId} onChange={(e) => set("jobId", e.target.value)}>
            <option value="">Not tied to a job</option>
            {jobChoices.map((j) => <option key={j.id} value={j.id}>{fmtShort(j.jobDate)}{j.reference ? " · " + j.reference : ""}</option>)}
          </select>
        </Field>
      )}
      <Field label="Notes (optional)"><textarea className="input" value={d.notes} onChange={(e) => set("notes", e.target.value)} placeholder="What's in it, anything the dock should know" maxLength={4000} style={{ minHeight: 64 }} /></Field>
      {err && <div className="note red">{err}</div>}
      <div className="row" style={{ justifyContent: "flex-end" }}>
        <button className="btn ghost" onClick={onClose}>Cancel</button>
        <button className="btn primary" disabled={busy || !d.clientId} onClick={save}>{busy ? "Sending…" : clients ? "Add delivery" : "Send alert"}</button>
      </div>
    </Modal>
  );
}

export function deliveryLine(d) {
  return [d.carrier, d.tracking, d.pallets !== "" && `${d.pallets} pallet${Number(d.pallets) === 1 ? "" : "s"}`, d.cartons !== "" && `${d.cartons} carton${Number(d.cartons) === 1 ? "" : "s"}`].filter(Boolean).join(" · ") || "No details given";
}

/* ---- set a new password ------------------------------------------------------ */
export function PasswordForm({ me, onDone }) {
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (busy) return;
    if (a.length < 8) { setErr("Use at least 8 characters."); return; }
    if (a !== b) { setErr("Those two passwords don't match."); return; }
    setBusy(true); setErr("");
    const { error } = await sb.auth.updateUser({ password: a });
    if (error) { setBusy(false); setErr("Couldn't set that password — " + error.message); return; }
    const { error: e2 } = await sb.from("profiles").update({ must_change_password: false }).eq("id", me.id);
    setBusy(false);
    if (e2) { setErr("Password changed, but couldn't finish — " + e2.message); return; }
    setA(""); setB("");
    onDone();
  };
  const onKey = (e) => e.key === "Enter" && save();
  return (
    <div className="stack" style={{ gap: 12 }}>
      <Field label="New password"><input className="input" type="password" autoComplete="new-password" value={a} onChange={(e) => { setA(e.target.value); setErr(""); }} onKeyDown={onKey} placeholder="At least 8 characters" /></Field>
      <Field label="New password again"><input className="input" type="password" autoComplete="new-password" value={b} onChange={(e) => { setB(e.target.value); setErr(""); }} onKeyDown={onKey} /></Field>
      {err && <div style={{ color: "var(--red)", fontSize: 13 }}>{err}</div>}
      <div><button onClick={save} disabled={busy} className="btn primary">{busy ? "Saving…" : "Save password"}</button></div>
    </div>
  );
}
