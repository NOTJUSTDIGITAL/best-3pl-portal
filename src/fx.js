/* Small moments of delight: confetti, a success tick, and the sign-in ident.
   All of it is skipped for anyone with Reduce Motion switched on. */
const calm = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/* A burst of confetti in the brand colors, drawn on a throwaway canvas. */
export function confetti() {
  if (calm()) return;
  const c = document.createElement("canvas");
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = window.innerWidth, H = window.innerHeight;
  c.width = W * dpr; c.height = H * dpr;
  c.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:90";
  document.body.appendChild(c);
  const g = c.getContext("2d"); g.scale(dpr, dpr);
  const colors = ["#A66D56", "#F07C2A", "#F4B830", "#3A74F2", "#ECF2E8", "#34C759"];
  const n = Math.min(160, Math.round(W / 6) + 50);
  const parts = Array.from({ length: n }, (_, i) => {
    const left = i % 2 === 0;                       // two cannons, bottom corners
    const a = (left ? -Math.PI / 3 : -2 * Math.PI / 3) + (Math.random() - 0.5) * 0.9;
    const v = (0.55 + Math.random() * 0.75) * Math.min(1100, Math.max(620, H * 1.05));
    return { x: left ? -10 : W + 10, y: H * 0.85, vx: Math.cos(a) * v, vy: Math.sin(a) * v, w: 6 + Math.random() * 6, h: 8 + Math.random() * 8,
      r: Math.random() * 6.3, vr: (Math.random() - 0.5) * 12, c: colors[i % colors.length], round: Math.random() < 0.25, sway: Math.random() * 6.3 };
  });
  const t0 = performance.now(); let last = t0;
  const tick = (now) => {
    const dt = Math.min(0.033, (now - last) / 1000); last = now;
    const age = (now - t0) / 1000;
    g.clearRect(0, 0, W, H);
    for (const p of parts) {
      p.vy += 1500 * dt; p.vx *= 1 - 1.2 * dt; p.vy *= 1 - 0.9 * dt;
      p.x += (p.vx + Math.sin(age * 5 + p.sway) * 40) * dt; p.y += p.vy * dt; p.r += p.vr * dt;
      g.save(); g.translate(p.x, p.y); g.rotate(p.r);
      g.globalAlpha = Math.max(0, Math.min(1, 2.6 - age));
      g.fillStyle = p.c;
      if (p.round) { g.beginPath(); g.arc(0, 0, p.w / 2, 0, 6.3); g.fill(); }
      else g.fillRect(-p.w / 2, -p.h / 2 * Math.abs(Math.cos(age * 6 + p.sway)), p.w, p.h * Math.abs(Math.cos(age * 6 + p.sway)));
      g.restore();
    }
    if (age < 2.6) requestAnimationFrame(tick); else c.remove();
  };
  requestAnimationFrame(tick);
}

/* A tick that draws itself, with a short line of text. */
export function success(text, withConfetti = true) {
  const el = document.createElement("div");
  el.className = "success-pop";
  el.setAttribute("role", "status");
  const tick = '<svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="23"/><path d="M15 27l8 8 15-17"/></svg>';
  el.innerHTML = tick + "<span></span>";
  el.querySelector("span").textContent = text;
  document.body.appendChild(el);
  if (withConfetti) confetti();
  setTimeout(() => el.classList.add("out"), 1700);
  setTimeout(() => el.remove(), 2100);
}

/* The Best 3PL ident, played once after someone signs in by hand. Tap to skip. */
export function playIntro() {
  if (calm()) return;
  const wrap = document.createElement("div");
  wrap.className = "intro";
  const v = document.createElement("video");
  v.src = "/intro.mp4"; v.muted = true; v.playsInline = true; v.autoplay = true;
  v.setAttribute("playsinline", ""); v.setAttribute("muted", "");
  wrap.appendChild(v);
  let done = false;
  const end = () => { if (done) return; done = true; wrap.classList.add("out"); setTimeout(() => wrap.remove(), 450); };
  v.addEventListener("ended", end);
  v.addEventListener("error", end);
  wrap.addEventListener("click", end);
  setTimeout(end, 4500);                           // never hold anyone up
  document.body.appendChild(wrap);
  v.play?.().catch(end);
}
