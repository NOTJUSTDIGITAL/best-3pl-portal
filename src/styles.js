/* All of the portal's styling in one place, added to the page once.
   Design follows Apple's Human Interface Guidelines as applied to the web:
   system type, semantic colors with light and dark appearance, a sidebar on
   wide screens that becomes a tab bar on phones, sheets for short tasks,
   44pt touch targets, and motion that respects Reduce Motion. The brand
   color is saved for primary actions, selection and status. */
export const CSS = `
:root{
  color-scheme: light dark;
  --paper:#F2F2F7; --card:#FFFFFF; --raised:#FFFFFF; --fill:rgba(118,118,128,.12); --fill2:rgba(118,118,128,.08);
  --ink:#1D1D1F; --muted:#6E6E73; --faint:#8E8E93;
  --line:rgba(60,60,67,.16); --line2:rgba(60,60,67,.10);
  --brand:#A0644C; --brand-hover:#8E563F; --brand-dark:#8A4F38; --on-brand:#FFFFFF;
  --tint:rgba(166,109,86,.11); --tint-line:rgba(166,109,86,.28);
  --chart:#B4623E; --chart-hl:#8E4A2C;
  --green:#1E7B34; --green-bg:rgba(52,199,89,.16);
  --amber:#8F5200; --amber-bg:rgba(255,159,10,.18);
  --blue:#0A5FC2; --blue-bg:rgba(0,122,255,.12);
  --red:#C4281C; --red-bg:rgba(255,59,48,.12);
  --danger-fill:#C4281C; --glass:rgba(250,250,252,.78); --shadow:0 1px 2px rgba(0,0,0,.04), 0 8px 24px rgba(0,0,0,.05);
  --shadow-pop:0 20px 60px rgba(0,0,0,.22);
  --sans:-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
  --round:ui-rounded, "SF Pro Rounded", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  --mono:ui-monospace, "SF Mono", SFMono-Regular, Menlo, Consolas, monospace;
  --ease:cubic-bezier(.2,.8,.2,1);
  --safe-b:env(safe-area-inset-bottom, 0px); --safe-t:env(safe-area-inset-top, 0px);
}
@media (prefers-color-scheme: dark){
  :root:not([data-theme="light"]){
    --paper:#000000; --card:#1C1C1E; --raised:#2C2C2E; --fill:rgba(118,118,128,.24); --fill2:rgba(118,118,128,.16);
    --ink:#F5F5F7; --muted:#98989D; --faint:#6E6E73;
    --line:rgba(84,84,88,.65); --line2:rgba(84,84,88,.4);
    --brand:#B8734F; --brand-hover:#C7825E; --brand-dark:#E3A283; --on-brand:#FFFFFF;
    --tint:rgba(214,140,108,.16); --tint-line:rgba(214,140,108,.34);
    --chart:#D9825B; --chart-hl:#EBA07E;
    --green:#30D158; --green-bg:rgba(48,209,88,.16);
    --amber:#FFB340; --amber-bg:rgba(255,159,10,.18);
    --blue:#64A8FF; --blue-bg:rgba(10,132,255,.2);
    --red:#FF6961; --red-bg:rgba(255,69,58,.18);
    --glass:rgba(30,30,32,.72); --shadow:0 0 0 1px rgba(255,255,255,.04);
    --shadow-pop:0 20px 60px rgba(0,0,0,.6);
    --danger-fill:#D70015; color-scheme:dark;
  }
}
:root[data-theme="dark"]{
    --paper:#000000; --card:#1C1C1E; --raised:#2C2C2E; --fill:rgba(118,118,128,.24); --fill2:rgba(118,118,128,.16);
    --ink:#F5F5F7; --muted:#98989D; --faint:#6E6E73;
    --line:rgba(84,84,88,.65); --line2:rgba(84,84,88,.4);
    --brand:#B8734F; --brand-hover:#C7825E; --brand-dark:#E3A283; --on-brand:#FFFFFF;
    --tint:rgba(214,140,108,.16); --tint-line:rgba(214,140,108,.34);
    --chart:#D9825B; --chart-hl:#EBA07E;
    --green:#30D158; --green-bg:rgba(48,209,88,.16);
    --amber:#FFB340; --amber-bg:rgba(255,159,10,.18);
    --blue:#64A8FF; --blue-bg:rgba(10,132,255,.2);
    --red:#FF6961; --red-bg:rgba(255,69,58,.18);
    --glass:rgba(30,30,32,.72); --shadow:0 0 0 1px rgba(255,255,255,.04);
    --shadow-pop:0 20px 60px rgba(0,0,0,.6);
    --danger-fill:#D70015; color-scheme:dark;
}
:root[data-theme="light"]{color-scheme:light}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
html,body{margin:0;padding:0;background:var(--paper);color:var(--ink);font-family:var(--sans);font-size:15px;line-height:1.4;-webkit-font-smoothing:antialiased;-webkit-tap-highlight-color:transparent}
button,input,select,textarea{font-family:inherit;color:inherit}
a{color:var(--brand-dark)}
:focus-visible{outline:3px solid var(--tint-line);outline-offset:2px;border-radius:8px}
.num{font-variant-numeric:tabular-nums}
.mono{font-family:var(--mono)}
@keyframes rise{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
@keyframes fade{from{opacity:0}to{opacity:1}}
@keyframes pop{from{opacity:0;transform:scale(.97) translateY(6px)}to{opacity:1;transform:none}}
@keyframes sheet{from{transform:translateY(100%)}to{transform:none}}
@keyframes grow{from{transform:scaleY(0)}to{transform:none}}
@keyframes growx{from{transform:scaleX(0)}to{transform:none}}

/* ---- shell: sidebar on wide screens ---- */
.shell{display:grid;grid-template-columns:248px minmax(0,1fr);min-height:100vh;min-height:100dvh}
.side{position:sticky;top:0;height:100vh;height:100dvh;display:flex;flex-direction:column;padding:16px 12px;border-right:1px solid var(--line2);background:var(--glass)}
.brand{display:flex;align-items:center;gap:11px;padding:6px 8px 16px;color:var(--ink);text-decoration:none}
.brand img{width:36px;height:36px;border-radius:9px;display:block;box-shadow:0 1px 3px rgba(0,0,0,.18)}
.brand b{font-size:16px;font-weight:700;letter-spacing:-.2px;display:block}
.brand small{display:block;font-size:12px;color:var(--muted)}
.side-new{margin:0 4px 14px;justify-content:center}
.nav{display:flex;flex-direction:column;gap:2px}
.nav a{display:flex;align-items:center;gap:11px;padding:8px 10px;border-radius:10px;color:var(--ink);text-decoration:none;font-size:15px;font-weight:500;transition:background .15s}
.nav a svg{color:var(--brand-dark);flex-shrink:0}
.nav a:hover{background:var(--fill2)}
.nav a.on{background:var(--tint);color:var(--brand-dark);font-weight:600}
.count{margin-left:auto;background:var(--brand);color:var(--on-brand);font-size:12px;font-weight:700;border-radius:99px;padding:1px 8px;min-width:22px;text-align:center;font-variant-numeric:tabular-nums}
.dot{width:8px;height:8px;border-radius:99px;background:#FF9F0A;margin-left:6px;flex-shrink:0}
.side-foot{margin-top:auto;border-top:1px solid var(--line2);padding:12px 8px 0;display:flex;align-items:center;gap:10px}
.avatar{width:32px;height:32px;border-radius:99px;background:var(--tint);color:var(--brand-dark);display:flex;align-items:center;justify-content:center;font-weight:700;font-size:13px;flex-shrink:0}
.side-user{font-size:13.5px;font-weight:600;line-height:1.25;min-width:0;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.side-user span{display:block;color:var(--muted);font-size:12px;font-weight:400}
.side-btn{display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;background:none;color:var(--muted);border:none;border-radius:8px;cursor:pointer}
.side-btn:hover{background:var(--fill);color:var(--ink)}
.main{min-width:0}
.page{max-width:1120px;margin:0 auto;padding:32px 32px 80px;animation:rise .35s var(--ease)}
.banner{font-size:13.5px;padding:10px 20px;text-align:center}
.banner.err{background:var(--red-bg);color:var(--red)}
.banner.warn{background:var(--amber-bg);color:var(--amber)}
.topbar,.tabbar{display:none}

/* ---- phones and small tablets: top bar + floating tab bar ---- */
@media (max-width: 860px){
  html,body{font-size:16px}
  .shell{display:block}
  .side{display:none}
  .topbar{display:flex;align-items:center;gap:10px;position:sticky;top:0;z-index:20;padding:calc(8px + var(--safe-t)) 16px 8px;background:var(--glass);-webkit-backdrop-filter:saturate(180%) blur(20px);backdrop-filter:saturate(180%) blur(20px);border-bottom:1px solid var(--line2)}
  .topbar .brand{padding:0;flex:1;min-width:0}
  .topbar .brand img{width:30px;height:30px;border-radius:8px}
  .topbar .brand small{display:none}
  .topbar .plus{width:36px;height:36px;border-radius:99px;background:var(--brand);color:var(--on-brand);display:flex;align-items:center;justify-content:center;text-decoration:none;flex-shrink:0}
  .tabbar{display:flex;position:fixed;z-index:25;left:10px;right:10px;bottom:calc(8px + var(--safe-b));padding:6px;border-radius:28px;background:var(--glass);-webkit-backdrop-filter:saturate(180%) blur(24px);backdrop-filter:saturate(180%) blur(24px);border:1px solid var(--line2);box-shadow:0 8px 30px rgba(0,0,0,.16)}
  .tabbar a{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;gap:2px;padding:7px 2px 6px;border-radius:22px;text-decoration:none;color:var(--muted);font-size:10.5px;font-weight:600;position:relative;transition:background .2s,color .2s}
  .tabbar a.on{color:var(--brand-dark);background:var(--tint)}
  .tabbar .count{position:absolute;top:2px;left:calc(50% + 6px);margin:0;font-size:10.5px;padding:0 5px;min-width:17px;line-height:17px}
  .page{padding:16px 16px calc(110px + var(--safe-b))}
  .hide-sm{display:none !important}
}

/* ---- page header ---- */
.ph{display:flex;align-items:flex-end;justify-content:space-between;gap:14px;flex-wrap:wrap;margin-bottom:22px}
.ph h1{margin:0;font-size:30px;font-weight:700;letter-spacing:-.6px;line-height:1.15}
.ph p{margin:5px 0 0;color:var(--muted);font-size:15px}
.ph .actions{display:flex;gap:8px;flex-wrap:wrap}
.crumbs{display:flex;align-items:center;gap:6px;font-size:13.5px;color:var(--muted);margin-bottom:8px;flex-wrap:wrap}
.crumbs a{color:var(--brand-dark);text-decoration:none;font-weight:500}
.crumbs a:hover{text-decoration:underline}
@media (max-width: 860px){ .ph h1{font-size:32px;letter-spacing:-.7px} .ph{margin-bottom:16px} }

/* ---- building blocks ---- */
.card{background:var(--card);border-radius:18px;padding:20px;box-shadow:var(--shadow)}
.card.flush{padding:0;overflow:hidden}
.card.accent{background:var(--card);box-shadow:var(--shadow), inset 0 0 0 1.5px var(--tint-line)}
.card .card.flush{box-shadow:none;background:var(--paper);border-radius:14px}
.card-h{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:14px;flex-wrap:wrap}
.card-h h2{margin:0;font-size:17px;font-weight:600;letter-spacing:-.2px}
.card-h .sub{color:var(--muted);font-size:13px;font-weight:400;margin-top:2px}
.grid{display:grid;gap:16px}
.g2{grid-template-columns:repeat(2,minmax(0,1fr))}
.g3{grid-template-columns:repeat(3,minmax(0,1fr))}
.g4{grid-template-columns:repeat(4,minmax(0,1fr))}
.g-main{grid-template-columns:minmax(0,1.7fr) minmax(0,1fr)}
@media (max-width: 980px){ .g4{grid-template-columns:repeat(2,minmax(0,1fr))} .g-main,.g3{grid-template-columns:1fr} }
@media (max-width: 860px){ .grid{gap:12px} .g2{grid-template-columns:1fr} .card{padding:16px;border-radius:16px} }
.stack{display:flex;flex-direction:column;gap:16px}
.row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.spacer{flex:1}
.section-t{font-size:13px;font-weight:600;color:var(--muted);text-transform:uppercase;letter-spacing:.3px;margin:6px 4px 10px}
.muted{color:var(--muted)}
.small{font-size:13px}
.empty{background:var(--card);border-radius:18px;padding:36px 20px;text-align:center;color:var(--muted);font-size:15px;box-shadow:var(--shadow)}
.note{border-radius:12px;padding:11px 14px;font-size:14px;line-height:1.45}
.note.green{background:var(--green-bg);color:var(--green)}
.note.amber{background:var(--amber-bg);color:var(--amber)}
.note.red{background:var(--red-bg);color:var(--red)}
.note.tint{background:var(--tint);color:var(--brand-dark)}
.note a{color:inherit}

/* stat tiles */
.stat{background:var(--card);border:none;border-radius:18px;padding:16px 18px;display:flex;flex-direction:column;gap:3px;text-align:left;font:inherit;color:inherit;box-shadow:var(--shadow);transition:transform .2s var(--ease), box-shadow .2s}
button.stat{cursor:pointer}
button.stat:hover{transform:translateY(-2px);box-shadow:0 2px 4px rgba(0,0,0,.05), 0 14px 30px rgba(0,0,0,.09)}
button.stat:active{transform:scale(.98)}
.stat .k{display:flex;align-items:center;gap:7px;color:var(--muted);font-size:13px;font-weight:500}
.stat .k svg{color:var(--brand-dark)}
.stat .v{font-family:var(--round);font-size:34px;font-weight:700;line-height:1.1;font-variant-numeric:tabular-nums;letter-spacing:-.5px}
.stat .d{color:var(--muted);font-size:12.5px}
@media (max-width: 860px){ .stat{padding:14px 16px;border-radius:16px} .stat .v{font-size:30px} }

/* buttons: capsules; brand color only on the primary action */
.btn{display:inline-flex;align-items:center;gap:7px;font-size:15px;font-weight:600;border:none;border-radius:99px;padding:8px 16px;min-height:36px;cursor:pointer;text-decoration:none;line-height:1.2;white-space:nowrap;transition:background .15s, transform .15s var(--ease), opacity .15s}
.btn:active:not(:disabled){transform:scale(.96)}
.btn:disabled{opacity:.4;cursor:not-allowed}
.btn.primary{background:var(--brand);color:var(--on-brand)}
.btn.primary:hover:not(:disabled){background:var(--brand-hover)}
.btn.ghost{background:var(--fill);color:var(--brand-dark)}
.btn.ghost:hover:not(:disabled){background:var(--tint)}
.btn.success{background:#248A3D;color:#fff}
.btn.danger{background:var(--danger-fill);color:#fff}
.btn.sm{font-size:13.5px;padding:6px 12px;min-height:30px}
.link{display:inline-flex;align-items:center;gap:5px;background:none;border:none;cursor:pointer;color:var(--brand-dark);font-size:14px;font-weight:500;padding:0;text-decoration:none}
.link:hover{text-decoration:underline}
.link.red{color:var(--red)}
@media (max-width: 860px){ .btn{min-height:44px;padding:10px 18px;font-size:16px} .btn.sm{min-height:36px;font-size:14.5px;padding:7px 14px} .link{min-height:32px} }

/* form fields */
.field{display:block}
.field>span{display:block;font-size:13px;font-weight:500;color:var(--muted);margin-bottom:6px}
.input{width:100%;padding:9px 12px;font-size:15px;border:1px solid transparent;border-radius:11px;background:var(--fill);color:var(--ink);transition:background .15s, box-shadow .15s;min-height:38px}
.input::placeholder{color:var(--faint)}
.input:focus{outline:none;background:var(--card);box-shadow:0 0 0 3.5px var(--tint-line);border-color:var(--brand)}
.input:disabled{opacity:.6}
select.input{appearance:none;-webkit-appearance:none;padding-right:32px;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath d='M3 4.5l3 3 3-3' fill='none' stroke='%238E8E93' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 11px center}
textarea.input{min-height:84px;resize:vertical;line-height:1.45}
.input.mono{font-family:var(--mono);font-size:14px}
.fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px}
@media (max-width: 860px){ .input,.input.mono{font-size:16px;min-height:44px;padding:11px 13px} .fields{grid-template-columns:repeat(auto-fit,minmax(140px,1fr))} }

/* chips + badges */
.chips{display:flex;flex-wrap:wrap;gap:5px}
.chip{display:inline-flex;align-items:center;gap:5px;background:var(--fill2);color:var(--ink);border-radius:8px;padding:3px 9px;font-size:12.5px;font-weight:500;line-height:1.45;white-space:nowrap}
.chip i{font-style:normal;color:var(--muted);font-weight:400}
.badge{display:inline-flex;align-items:center;gap:5px;border-radius:99px;padding:3px 10px;font-size:12px;font-weight:600;white-space:nowrap}
.badge.amber{background:var(--amber-bg);color:var(--amber)}
.badge.green{background:var(--green-bg);color:var(--green)}
.badge.brown{background:var(--tint);color:var(--brand-dark)}
.badge.blue{background:var(--blue-bg);color:var(--blue)}
.badge.gray{background:var(--fill);color:var(--muted)}
.badge.red{background:var(--red-bg);color:var(--red)}
.new-pill{background:#FF9F0A;color:#3D2500;border-radius:99px;font-size:11px;font-weight:700;padding:1px 8px}

/* tables on wide screens, inset list rows on phones */
.tbl{width:100%;border-collapse:collapse;font-size:14.5px}
.tbl th{text-align:left;font-size:12.5px;color:var(--muted);font-weight:500;padding:11px 18px;border-bottom:1px solid var(--line2);white-space:nowrap}
.tbl td{padding:13px 18px;border-bottom:1px solid var(--line2);vertical-align:top}
.tbl tr:last-child td{border-bottom:none}
.tbl tr.click{cursor:pointer;transition:background .12s}
.tbl tr.click:hover td{background:var(--fill2)}
.tbl td.r,.tbl th.r{text-align:right}
.tbl .strong{font-weight:600}
.tbl-wrap{overflow-x:auto}
@media (max-width: 760px){
  .tbl.cards thead{display:none}
  .tbl.cards, .tbl.cards tbody, .tbl.cards tr, .tbl.cards td{display:block;width:100% !important}
  .tbl.cards tr{padding:12px 16px;border-bottom:1px solid var(--line2)}
  .tbl.cards tr:last-child{border-bottom:none}
  .tbl.cards tr.click:active{background:var(--fill2)}
  .tbl.cards td{padding:3px 0;border:none;background:none !important}
  .tbl.cards td.r{text-align:left}
  .tbl.cards td:empty{display:none}
  .tbl.cards td>.stack{flex-direction:row;flex-wrap:wrap;margin-top:3px}
  .tbl.cards td[data-l]::before{content:attr(data-l) " ";color:var(--muted);font-size:13px}
}

/* toolbar, segmented control, tabs */
.toolbar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:14px}
.toolbar .input{width:auto;min-width:160px}
.search{position:relative;flex:1 1 240px;max-width:440px}
.search svg{position:absolute;left:12px;top:50%;transform:translateY(-50%);color:var(--faint)}
.search .input{padding-left:36px;width:100%}
.seg{display:inline-flex;max-width:100%;overflow-x:auto;background:var(--fill);border-radius:10px;padding:2px;gap:0;scrollbar-width:none}
.seg::-webkit-scrollbar{display:none}
.seg button{white-space:nowrap;border:none;background:none;padding:6px 13px;border-radius:8px;font-size:13.5px;font-weight:500;color:var(--ink);cursor:pointer;transition:background .2s, box-shadow .2s}
.seg button.on{background:var(--raised);font-weight:600;box-shadow:0 1px 3px rgba(0,0,0,.12), 0 0 0 .5px rgba(0,0,0,.04)}
.tabs{display:flex;gap:4px;margin-bottom:18px;overflow-x:auto;scrollbar-width:none;background:var(--fill);border-radius:11px;padding:2px;width:fit-content;max-width:100%}
.tabs::-webkit-scrollbar{display:none}
.tabs a{padding:7px 14px;text-decoration:none;color:var(--ink);font-weight:500;font-size:14px;border-radius:9px;white-space:nowrap;display:inline-flex;gap:7px;align-items:center;transition:background .2s}
.tabs a.on{background:var(--raised);font-weight:600;box-shadow:0 1px 3px rgba(0,0,0,.12), 0 0 0 .5px rgba(0,0,0,.04)}
.tabs a svg{color:var(--brand-dark)}
.tabs .count{margin:0;background:var(--fill);color:var(--ink);font-size:12px}
@media (max-width: 860px){ .toolbar .input{flex:1 1 140px;min-width:0} .search{max-width:none;flex-basis:100%} .seg button{padding:8px 13px;font-size:14px} .tabs a{padding:9px 14px} }

/* list rows */
.rows{display:flex;flex-direction:column}
.rowlink{display:flex;align-items:center;gap:12px;padding:13px 18px;border:none;border-bottom:1px solid var(--line2);text-decoration:none;color:inherit;background:none;width:100%;text-align:left;font:inherit;cursor:pointer;transition:background .12s}
.rowlink:last-child{border-bottom:none}
.rowlink:hover,.rowlink:active{background:var(--fill2)}
.rowlink .main-c{min-width:0;flex:1}
.rowlink .t{font-weight:600;font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rowlink .s{color:var(--muted);font-size:13px;margin-top:2px}

/* service toggles in the job form */
.svc{background:var(--card);border-radius:16px;margin-bottom:10px;overflow:hidden;box-shadow:var(--shadow);transition:box-shadow .2s}
.svc.on{box-shadow:var(--shadow), inset 0 0 0 1.5px var(--tint-line)}
.svc-h{width:100%;display:flex;align-items:center;gap:13px;padding:13px 16px;min-height:56px;background:transparent;border:none;cursor:pointer;text-align:left}
.svc-h .ic{width:32px;height:32px;border-radius:9px;background:var(--fill);color:var(--muted);display:flex;align-items:center;justify-content:center;flex-shrink:0;transition:background .2s,color .2s}
.svc.on .svc-h .ic{background:var(--brand);color:var(--on-brand)}
.svc-h b{font-size:16px;font-weight:600} .svc-h small{display:block;color:var(--muted);font-size:13px;margin-top:1px}
.switch{width:51px;height:31px;border-radius:99px;background:var(--fill);position:relative;flex-shrink:0;transition:background .25s}
.switch::after{content:"";position:absolute;top:2px;left:2px;width:27px;height:27px;border-radius:99px;background:#fff;box-shadow:0 2px 5px rgba(0,0,0,.2);transition:transform .25s var(--ease)}
.svc.on .switch{background:var(--brand)} .svc.on .switch::after{transform:translateX(20px)}
.svc-b{padding:4px 16px 16px;display:flex;flex-direction:column;gap:12px;animation:fade .25s}
.choice{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px}
.choice button{text-align:left;border:none;background:var(--fill);border-radius:12px;padding:11px 14px;cursor:pointer;font-size:14px;transition:background .15s, box-shadow .15s}
.choice button b{display:block;font-size:15px;font-weight:600}
.choice button.on{background:var(--tint);box-shadow:inset 0 0 0 1.5px var(--brand)}
.subcard{background:var(--fill2);border-radius:12px;padding:12px}
.savebar{display:flex;justify-content:flex-end;align-items:center;gap:10px;margin-top:18px}
@media (max-width: 860px){ .savebar{position:sticky;bottom:calc(84px + var(--safe-b));z-index:5;background:var(--glass);-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px);padding:8px;border-radius:99px;box-shadow:0 6px 24px rgba(0,0,0,.14);border:1px solid var(--line2)} .savebar .btn{flex:1;justify-content:center} }

/* detail lists */
.kv{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:0 26px}
.kv div{display:flex;justify-content:space-between;gap:10px;font-size:14.5px;padding:8px 0;border-bottom:1px solid var(--line2)}
.kv span{color:var(--muted)} .kv b{font-weight:600;text-align:right;font-variant-numeric:tabular-nums}
.svc-block{padding:16px 0;border-top:1px solid var(--line2)}
.svc-block:first-of-type{border-top:none;padding-top:0}
.svc-block:last-child{padding-bottom:0}
.svc-block h3{margin:0 0 6px;font-size:15.5px;font-weight:600;display:flex;align-items:center;gap:9px;flex-wrap:wrap}
.info-l{font-size:12.5px;font-weight:500;color:var(--muted);display:flex;align-items:center;gap:6px}
.info-v{font-size:15px;margin-top:2px;white-space:pre-wrap}
.trail{font-size:13.5px;color:var(--muted);display:flex;flex-direction:column;gap:8px}
.trail div{display:flex;gap:8px;align-items:baseline}
.trail b{color:var(--ink);font-weight:600}

/* charts */
.chart{position:relative}
.chart svg{display:block;width:100%;height:auto;overflow:visible}
.chart .bar{fill:var(--chart);transform-box:fill-box;transform-origin:bottom;animation:grow .6s var(--ease) both;transition:fill .15s}
.chart .bar.hl{fill:var(--chart-hl)}
.chart .grid-l{stroke:var(--line2);stroke-width:1}
.chart .axis-t{fill:var(--muted);font-size:11px;font-family:var(--sans)}
.chart .val-t{fill:var(--ink);font-size:11.5px;font-weight:600;font-family:var(--sans)}
.tip{position:absolute;pointer-events:none;background:var(--raised);box-shadow:0 8px 24px rgba(0,0,0,.16), 0 0 0 .5px var(--line);border-radius:11px;padding:7px 11px;font-size:12.5px;white-space:nowrap;transform:translate(-50%,-100%);z-index:3;animation:fade .12s}
.tip b{display:block;font-size:15px;font-weight:600;font-variant-numeric:tabular-nums}
.hbar{display:grid;grid-template-columns:minmax(110px,max-content) 1fr 36px;gap:9px 12px;align-items:center;font-size:14px}
.hbar .track{height:8px;background:var(--fill);border-radius:99px;overflow:hidden}
.hbar .fill{height:100%;background:var(--chart);border-radius:99px;transform-origin:left;animation:growx .7s var(--ease) both}
.hbar .n{text-align:right;font-weight:600;font-variant-numeric:tabular-nums}

/* modal on wide screens, sheet on phones */
.overlay{position:fixed;inset:0;background:rgba(0,0,0,.32);display:flex;align-items:flex-start;justify-content:center;padding:20px;z-index:40;overflow-y:auto;animation:fade .2s;-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px)}
.modal{background:var(--card);border-radius:20px;width:100%;max-width:480px;padding:22px;margin-top:7vh;box-shadow:var(--shadow-pop);display:flex;flex-direction:column;gap:14px;animation:pop .28s var(--ease)}
.modal.wide{max-width:620px}
.modal .card.flush{background:var(--fill2);box-shadow:none;border-radius:14px}
.modal-h{display:flex;justify-content:space-between;align-items:center;gap:10px}
.modal-h h2{margin:0;font-size:19px;font-weight:700;letter-spacing:-.3px}
.x{background:var(--fill);border:none;cursor:pointer;color:var(--muted);width:30px;height:30px;border-radius:99px;display:flex;align-items:center;justify-content:center;flex-shrink:0}
.x:hover{color:var(--ink)}
@media (max-width: 640px){
  .overlay{padding:0;align-items:flex-end;overflow:hidden}
  .modal,.modal.wide{max-width:none;margin:0;border-radius:22px 22px 0 0;padding:10px 18px calc(18px + var(--safe-b));max-height:92vh;max-height:92dvh;overflow-y:auto;animation:sheet .38s var(--ease)}
  .modal::before{content:"";width:36px;height:5px;border-radius:99px;background:var(--fill);align-self:center;flex-shrink:0;margin-bottom:2px}
  .modal .row .btn{flex:1;justify-content:center}
}

/* sign-in and other gate screens */
.gate{min-height:100vh;min-height:100dvh;background:var(--paper);display:flex;align-items:center;justify-content:center;padding:20px}
.gate-card{width:100%;max-width:400px;background:var(--card);border-radius:22px;padding:32px;box-shadow:var(--shadow), 0 30px 80px rgba(0,0,0,.08);animation:pop .4s var(--ease)}
.gate-card p{color:var(--muted);font-size:15px;line-height:1.5;margin:0 0 16px}
.gate-brand{display:flex;flex-direction:column;align-items:center;gap:12px;margin-bottom:22px;text-align:center}
.gate-brand img{width:64px;height:64px;border-radius:15px;display:block;box-shadow:0 6px 18px rgba(110,70,54,.3)}
.gate-brand b{font-size:22px;font-weight:700;letter-spacing:-.4px}

.cb{width:20px;height:20px;accent-color:var(--brand);cursor:pointer;margin:0}
.drop{border:1.5px dashed var(--line);border-radius:14px;padding:16px;text-align:center;font-size:14px;color:var(--muted);cursor:pointer;background:var(--fill2);transition:border-color .15s, background .15s}
.drop:hover{border-color:var(--brand);background:var(--tint)}
.drop.has{border-style:solid;border-color:transparent;color:var(--ink);text-align:left}

@media (prefers-reduced-motion: reduce){
  *,*::before,*::after{animation-duration:.01ms !important;animation-iteration-count:1 !important;transition-duration:.01ms !important}
}
@media (prefers-reduced-transparency: reduce){
  .side,.topbar,.tabbar,.savebar{background:var(--card);-webkit-backdrop-filter:none;backdrop-filter:none}
  .overlay{-webkit-backdrop-filter:none;backdrop-filter:none}
}
@media (prefers-contrast: more){
  :root{--line:rgba(60,60,67,.4);--line2:rgba(60,60,67,.3);--muted:#48484A}
  .card,.stat,.svc{box-shadow:0 0 0 1px var(--line)}
}

/* ---- client portal + conversations + notifications ---- */
.actions2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.act{display:flex;align-items:center;gap:14px;background:var(--card);border:none;border-radius:18px;padding:16px 18px;box-shadow:var(--shadow);text-align:left;cursor:pointer;text-decoration:none;color:var(--ink);font:inherit;transition:transform .2s var(--ease), box-shadow .2s}
.act:hover{transform:translateY(-2px);box-shadow:0 2px 4px rgba(0,0,0,.05), 0 14px 30px rgba(0,0,0,.09)}
.act:active{transform:scale(.98)}
.act .ic{width:44px;height:44px;border-radius:12px;background:var(--brand);color:var(--on-brand);display:flex;align-items:center;justify-content:center;flex-shrink:0}
.act.alt .ic{background:var(--tint);color:var(--brand-dark)}
.act b{display:block;font-size:16.5px;font-weight:600;letter-spacing:-.2px}
.act span{display:block;color:var(--muted);font-size:13.5px;margin-top:1px}
@media (max-width: 560px){ .actions2{grid-template-columns:1fr} }
.steps{display:flex;gap:6px;margin-top:10px}
.steps i{flex:1;height:5px;border-radius:99px;background:var(--fill)}
.steps i.on{background:var(--brand)}
.steps.hold i.on{background:#FF9F0A}
.steps-l{display:flex;justify-content:space-between;font-size:12px;color:var(--muted);margin-top:6px}
.steps-l b{color:var(--ink);font-weight:600}
.quote{background:var(--fill2);border-radius:12px;padding:10px 13px;font-size:14.5px;line-height:1.45;white-space:pre-wrap}
.quote small{display:block;color:var(--muted);font-size:12.5px;margin-bottom:2px;font-weight:500}
.chat{display:flex;flex-direction:column;gap:8px;max-height:380px;overflow-y:auto;padding:2px}
.msg{max-width:82%;align-self:flex-start;display:flex;flex-direction:column;gap:2px}
.msg .b{background:var(--fill);border-radius:18px;border-bottom-left-radius:6px;padding:8px 13px;font-size:15px;line-height:1.4;white-space:pre-wrap;overflow-wrap:anywhere}
.msg .m{font-size:11.5px;color:var(--muted);padding:0 6px}
.msg .m b{color:var(--ink);font-weight:600}
.msg.me{align-self:flex-end;align-items:flex-end}
.msg.me .b{background:var(--brand);color:var(--on-brand);border-radius:18px;border-bottom-right-radius:6px}
.composer{display:flex;gap:8px;align-items:flex-end;margin-top:12px}
.composer textarea.input{min-height:40px;height:40px;max-height:140px;border-radius:20px;resize:none;padding:9px 14px}
.composer .send{width:40px;height:40px;border-radius:99px;border:none;background:var(--brand);color:var(--on-brand);display:flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0;transition:transform .15s var(--ease), opacity .15s}
.composer .send:disabled{opacity:.35;cursor:default}
.composer .send:active:not(:disabled){transform:scale(.92)}
.notif{display:flex;gap:12px;align-items:flex-start}
.notif .u{width:9px;height:9px;border-radius:99px;background:var(--brand);margin-top:6px;flex-shrink:0}
.notif .u.read{background:transparent}
.notif .t{white-space:normal}
.bell{position:relative;width:36px;height:36px;border-radius:99px;background:var(--fill);color:var(--ink);display:flex;align-items:center;justify-content:center;text-decoration:none;flex-shrink:0}
.bell .count{position:absolute;top:-4px;right:-5px;margin:0;font-size:10.5px;padding:0 5px;min-width:17px;line-height:17px}
.client-top{position:sticky;top:0;z-index:20;background:var(--glass);-webkit-backdrop-filter:saturate(180%) blur(20px);backdrop-filter:saturate(180%) blur(20px);border-bottom:1px solid var(--line2)}
.client-top .in{max-width:880px;margin:0 auto;display:flex;align-items:center;gap:14px;padding:calc(10px + var(--safe-t)) 24px 10px}
.client-top .brand{padding:0}
.client-top nav{display:flex;gap:2px;margin-left:10px;flex:1}
.client-top nav a{padding:7px 12px;border-radius:99px;text-decoration:none;color:var(--ink);font-size:14.5px;font-weight:500;display:inline-flex;align-items:center;gap:6px}
.client-top nav a:hover{background:var(--fill2)}
.client-top nav a.on{background:var(--tint);color:var(--brand-dark);font-weight:600}
.client-top nav .count{margin:0;font-size:11.5px;padding:0 6px;min-width:18px}
.client .page{max-width:880px}
.client .tabbar{display:none}
@media (max-width: 860px){
  .client-top .in{padding:calc(8px + var(--safe-t)) 16px 8px}
  .client-top nav{display:none}
  .client-top .brand{flex:1}
  .client .tabbar{display:flex}
  .chat{max-height:none}
}
@media (prefers-reduced-transparency: reduce){ .client-top{background:var(--card);-webkit-backdrop-filter:none;backdrop-filter:none} }

/* ---- delight: ident, success tick, small motion ---- */
.intro{position:fixed;inset:0;z-index:100;background:#050506;display:flex;align-items:center;justify-content:center;cursor:pointer;transition:opacity .45s}
.intro.out{opacity:0;pointer-events:none}
.intro video{width:min(100vw,100vh);height:min(100vw,100vh);max-width:760px;max-height:760px;object-fit:contain;display:block}
.success-pop{position:fixed;left:50%;top:38%;z-index:95;transform:translate(-50%,-50%);background:var(--glass);-webkit-backdrop-filter:saturate(180%) blur(24px);backdrop-filter:saturate(180%) blur(24px);border:1px solid var(--line2);border-radius:26px;padding:22px 30px 18px;display:flex;flex-direction:column;align-items:center;gap:10px;box-shadow:var(--shadow-pop);font-weight:600;font-size:17px;letter-spacing:-.2px;animation:pop .35s var(--ease);transition:opacity .35s, transform .35s;pointer-events:none;text-align:center;max-width:86vw}
.success-pop.out{opacity:0;transform:translate(-50%,-56%) scale(.96)}
.success-pop svg{width:58px;height:58px;fill:none;stroke-linecap:round;stroke-linejoin:round}
.success-pop circle{stroke:#34C759;stroke-width:3.5;stroke-dasharray:145;stroke-dashoffset:145;animation:draw .5s .05s var(--ease) forwards}
.success-pop path{stroke:#34C759;stroke-width:4.5;stroke-dasharray:40;stroke-dashoffset:40;animation:draw .35s .4s var(--ease) forwards}
@keyframes draw{to{stroke-dashoffset:0}}
@keyframes badge-pop{0%{transform:scale(.4)}60%{transform:scale(1.25)}100%{transform:scale(1)}}
@keyframes wiggle{0%,100%{transform:rotate(0)}25%{transform:rotate(-14deg)}75%{transform:rotate(12deg)}}
@keyframes nudge{0%{transform:scale(.8) translateY(3px)}60%{transform:scale(1.14)}100%{transform:none}}
@keyframes breathe{0%,100%{opacity:1}50%{opacity:.45}}
.count{animation:badge-pop .45s var(--ease)}
.bell:has(.count) svg{animation:wiggle .6s .3s var(--ease) 2;transform-origin:50% 10%}
.tabbar a.on svg{animation:nudge .35s var(--ease)}
.badge.amber svg{animation:breathe 2.2s ease-in-out infinite}
.rows>.rowlink,.tbl tbody tr,.stack>.card,.grid>.stat,.grid>.card{animation:rise .4s var(--ease) both}
.rows>.rowlink:nth-child(2),.tbl tbody tr:nth-child(2),.stack>.card:nth-child(2),.grid>.stat:nth-child(2){animation-delay:.04s}
.rows>.rowlink:nth-child(3),.tbl tbody tr:nth-child(3),.stack>.card:nth-child(3),.grid>.stat:nth-child(3){animation-delay:.08s}
.rows>.rowlink:nth-child(4),.tbl tbody tr:nth-child(4),.stack>.card:nth-child(4),.grid>.stat:nth-child(4){animation-delay:.12s}
.rows>.rowlink:nth-child(5),.tbl tbody tr:nth-child(5),.stack>.card:nth-child(5){animation-delay:.16s}
.rows>.rowlink:nth-child(n+6),.tbl tbody tr:nth-child(n+6),.stack>.card:nth-child(n+6){animation-delay:.2s}
.act .ic svg{transition:transform .3s var(--ease)}
.act:hover .ic svg{transform:rotate(90deg) scale(1.1)}
.act.alt:hover .ic svg{transform:translateY(-2px) scale(1.12)}
.steps i.on{transform-origin:left;animation:growx .5s var(--ease) both}
.steps i.on:nth-child(2){animation-delay:.1s}.steps i.on:nth-child(3){animation-delay:.2s}.steps i.on:nth-child(4){animation-delay:.3s}
.msg{animation:rise .3s var(--ease)}
`;
