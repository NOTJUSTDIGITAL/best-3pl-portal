/* Shared building blocks used across the portal's pages. */
import { useState, useEffect, useRef } from "react";
import { CheckCircle2, Clock, X, Copy, FileCheck2, Receipt, Send, ThumbsUp, PauseCircle, XCircle } from "lucide-react";
import { LOGO } from "./logo.js";
import { jobServices, STATUS } from "./data.js";

/* ---- routing: the page lives in the address (#/jobs/123), so links, the
   browser's back button and bookmarks all work ------------------------------ */
export function useRoute() {
  const read = () => (window.location.hash.replace(/^#/, "") || "/").split("?")[0];
  const [path, setPath] = useState(read);
  useEffect(() => {
    const on = () => { setPath(read()); window.scrollTo(0, 0); };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return path.split("/").filter(Boolean);
}
export const go = (path) => { window.location.hash = path; };
export const back = (fallback) => {
  if (window.history.length > 1) window.history.back(); else go(fallback);
};

export function Gate({ title, children }) {
  return (
    <div className="gate">
      <div className="gate-card">
        <div className="gate-brand">
          <img src={LOGO} alt="" />
          <b>Best 3PL</b>
        </div>
        {title && <h1 style={{ margin: "0 0 8px", fontSize: 19, fontWeight: 700 }}>{title}</h1>}
        {children}
      </div>
    </div>
  );
}

export function PageHead({ title, sub, actions, crumbs }) {
  return (
    <>
      {crumbs && (
        <div className="crumbs">
          {crumbs.map((c, i) => (
            <span key={i} className="row" style={{ gap: 6 }}>
              {i > 0 && <span>/</span>}
              {c.href ? <a href={c.href}>{c.label}</a> : <span>{c.label}</span>}
            </span>
          ))}
        </div>
      )}
      <div className="ph">
        <div>
          <h1>{title}</h1>
          {sub && <p>{sub}</p>}
        </div>
        {actions && <div className="actions">{actions}</div>}
      </div>
    </>
  );
}

export const Empty = ({ children }) => <div className="empty">{children}</div>;

export function Field({ label, children, hint }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <div className="small muted" style={{ marginTop: 4 }}>{hint}</div>}
    </label>
  );
}
export function NumField({ label, value, onChange, money }) {
  return (
    <Field label={label}>
      <input className="input mono" type="number" min="0" step={money ? "0.01" : "1"} inputMode="decimal"
        value={value} onChange={(e) => onChange(e.target.value)} placeholder={money ? "0.00" : "0"} />
    </Field>
  );
}

export function Modal({ title, children, onClose, wide }) {
  useEffect(() => {
    const k = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="overlay" onMouseDown={onClose}>
      <div className={"modal" + (wide ? " wide" : "")} onMouseDown={(e) => e.stopPropagation()} role="dialog" aria-label={title}>
        <div className="modal-h">
          <h2>{title}</h2>
          <button className="x" onClick={onClose} aria-label="Close"><X size={20} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

const STATUS_ICON = { requested: Send, accepted: ThumbsUp, in_progress: Clock, on_hold: PauseCircle, completed: CheckCircle2, declined: XCircle };
export function StatusBadge({ status, forClient }) {
  const st = STATUS[status] || STATUS.in_progress;
  const Icon = STATUS_ICON[status] || Clock;
  return <span className={"badge " + st.tone}><Icon size={12} />{forClient ? st.client : st.label}</span>;
}
/* only meaningful once a job is complete */
export function BillingBadge({ job, invoice }) {
  if (job.status !== "completed") return null;
  if (job.billingStatus === "invoiced") {
    return <span className="badge blue"><FileCheck2 size={12} />{invoice?.number ? `Invoiced · ${invoice.number}` : "Invoiced"}</span>;
  }
  return <span className="badge brown"><Receipt size={12} />To Bill</span>;
}

export function ServiceChips({ job, empty = "No services tagged" }) {
  const s = jobServices(job);
  if (!s.length) return <span className="small muted">{empty}</span>;
  return (
    <div className="chips">
      {s.map((x) => <span key={x.key} className="chip">{x.label}{x.detail && <i>· {x.detail}</i>}</span>)}
    </div>
  );
}

export function Stat({ icon, label, value, detail, onClick }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag className="stat" onClick={onClick}>
      <div className="k">{icon}{label}</div>
      <div className="v">{typeof value === "number" ? <CountUp value={value} /> : value}</div>
      {detail && <div className="d">{detail}</div>}
    </Tag>
  );
}

export function Seg({ value, onChange, options }) {
  return (
    <div className="seg" role="tablist">
      {options.map(([v, label]) => (
        <button key={v} className={value === v ? "on" : ""} onClick={() => onChange(v)} role="tab" aria-selected={value === v}>{label}</button>
      ))}
    </div>
  );
}

export function CopyBlock({ text }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => { try { await navigator.clipboard.writeText(text); setCopied(true); } catch { setCopied(false); } };
  return (
    <div style={{ background: "var(--fill2)", borderRadius: 12, padding: 12 }}>
      <pre className="mono" style={{ margin: 0, fontSize: 13, whiteSpace: "pre-wrap", wordBreak: "break-all" }}>{text}</pre>
      <button onClick={copy} className="btn ghost sm" style={{ marginTop: 10 }}><Copy size={14} /> {copied ? "Copied" : "Copy"}</button>
    </div>
  );
}

/* ---- charts ---------------------------------------------------------------
   One series per chart, one axis, values in a hover tooltip, and the latest
   bar labeled so the current number reads without hovering. */
const niceMax = (m) => {
  if (m <= 4) return 4;
  const p = Math.pow(10, Math.floor(Math.log10(m)));
  for (const s of [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (s * p >= m) return s * p;
  return 10 * p;
};
const short = (n) => (n >= 10000 ? Math.round(n / 1000) + "k" : n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, "") + "k" : String(n));

export function BarChart({ data, unit, height = 190 }) {
  const ref = useRef(null);
  const [hover, setHover] = useState(null);
  const W = 640, H = height, L = 34, R = 8, T = 18, B = 26;
  const max = niceMax(Math.max(0, ...data.map((d) => d.value)));
  const iw = W - L - R, ih = H - T - B;
  const slot = iw / data.length;
  const bw = Math.min(38, slot * 0.62);
  const y = (v) => T + ih - (v / max) * ih;
  const ticks = [0, max / 2, max];
  const every = data.length > 8 ? 2 : 1;
  const last = data.length - 1;
  const tipPos = (i) => {
    const el = ref.current; if (!el) return {};
    const sx = el.clientWidth / W;
    return { left: (L + slot * i + slot / 2) * sx, top: y(data[i].value) * sx - 6 };
  };
  return (
    <div className="chart" ref={ref} onMouseLeave={() => setHover(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${unit} chart`}>
        {ticks.map((t) => (
          <g key={t}>
            <line className="grid-l" x1={L} x2={W - R} y1={y(t)} y2={y(t)} />
            <text className="axis-t" x={L - 6} y={y(t) + 4} textAnchor="end">{short(t)}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const x = L + slot * i + (slot - bw) / 2;
          const h = Math.max(0, T + ih - y(d.value));
          const r = Math.min(4, h);
          return (
            <g key={i}>
              {h > 0 && (
                <path className={"bar" + (hover === i ? " hl" : "")}
                  d={`M${x},${T + ih} L${x},${y(d.value) + r} Q${x},${y(d.value)} ${x + r},${y(d.value)} L${x + bw - r},${y(d.value)} Q${x + bw},${y(d.value)} ${x + bw},${y(d.value) + r} L${x + bw},${T + ih} Z`} />
              )}
              {(i % every === 0 || i === last) && (
                <text className="axis-t" x={x + bw / 2} y={H - 8} textAnchor="middle">{d.label}</text>
              )}
              {i === last && d.value > 0 && hover == null && (
                <text className="val-t" x={x + bw / 2} y={y(d.value) - 5} textAnchor="middle">{short(d.value)}</text>
              )}
              <rect x={L + slot * i} y={T} width={slot} height={ih} fill="transparent" tabIndex={0}
                onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onBlur={() => setHover(null)}
                aria-label={`${d.full || d.label}: ${d.value} ${unit}`} />
            </g>
          );
        })}
      </svg>
      {hover != null && (
        <div className="tip" style={tipPos(hover)}>
          <b>{data[hover].value.toLocaleString("en-US")} {unit}</b>
          <span className="muted">{data[hover].full || data[hover].label}</span>
        </div>
      )}
    </div>
  );
}

export function HBars({ rows, unit }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.some((r) => r.value)) return <div className="small muted">Nothing logged in this period yet.</div>;
  return (
    <div className="hbar">
      {rows.map((r) => (
        <div key={r.label} style={{ display: "contents" }} title={`${r.label}: ${r.value} ${unit}`}>
          <div>{r.label}</div>
          <div className="track"><div className="fill" style={{ width: `${(r.value / max) * 100}%` }} /></div>
          <div className="n">{r.value}</div>
        </div>
      ))}
    </div>
  );
}

/* Numbers on stat tiles count up to their value, and glide when it changes. */
function CountUp({ value }) {
  const [shown, setShown] = useState(() => (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? value : 0));
  const from = useRef(shown);
  useEffect(() => {
    const a = from.current, b = value;
    if (a === b || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) { from.current = b; setShown(b); return; }
    const t0 = performance.now(), dur = 650; let raf;
    const step = (now) => {
      const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      const v = Math.round(a + (b - a) * e);
      from.current = v; setShown(v);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return shown.toLocaleString("en-US");
}
