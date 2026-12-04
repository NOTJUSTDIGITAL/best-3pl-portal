/* All of the portal's styling in one place, added to the page once. */
export const CSS = `
:root{
  --paper:#F6F5F1; --card:#FFFFFF; --ink:#17181A; --muted:#6B6F76; --faint:#9A9DA3;
  --line:#E4E2DB; --line2:#EEECE6; --brand:#A66D56; --brand-dark:#8A5A47; --espresso:#6E4636;
  --espresso-2:#5C3A2D; --tint:#FBF6F2; --chart:#B4623E;
  --amber-bg:#FEF3C7; --amber:#92500A; --green-bg:#DCFCE7; --green:#166534;
  --red-bg:#FEE2E2; --red:#B42318; --blue-bg:#E7EEF7; --blue:#1F4B7A;
  --mono: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  --sans: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
}
*{box-sizing:border-box}
html,body{margin:0;padding:0;background:var(--paper);color:var(--ink);font-family:var(--sans);-webkit-font-smoothing:antialiased}
button{font-family:inherit}
a{color:var(--brand-dark)}
.num{font-variant-numeric:tabular-nums}
.mono{font-family:var(--mono)}

/* ---- shell ---- */
.shell{display:grid;grid-template-columns:232px 1fr;min-height:100vh;background:linear-gradient(to right,var(--espresso) 232px,var(--paper) 232px)}
.side{background:var(--espresso);color:#fff;display:flex;flex-direction:column;position:sticky;top:0;height:100vh;padding:18px 12px}
.brand{display:flex;align-items:center;gap:10px;padding:4px 8px 20px;background:none;border:none;color:#fff;cursor:pointer;text-align:left}
.brand img{width:34px;height:34px;border-radius:8px;display:block}
.brand b{font-family:var(--mono);letter-spacing:1px;font-size:16px}
.brand small{display:block;font-size:11px;color:rgba(255,255,255,.6);font-weight:500;letter-spacing:0;font-family:var(--sans)}
.nav{display:flex;flex-direction:column;gap:2px}
.nav a{display:flex;align-items:center;gap:11px;padding:9px 10px;border-radius:9px;color:rgba(255,255,255,.75);text-decoration:none;font-size:14px;font-weight:500}
.nav a:hover{background:rgba(255,255,255,.08);color:#fff}
.nav a.on{background:rgba(255,255,255,.14);color:#fff;font-weight:700}
.nav .count{margin-left:auto;background:#fff;color:var(--espresso);font-size:11.5px;font-weight:800;border-radius:99px;padding:1px 8px;font-variant-numeric:tabular-nums}
.nav .dot{width:7px;height:7px;border-radius:99px;background:#F5B84B;margin-left:6px}
.side-foot{margin-top:auto;border-top:1px solid rgba(255,255,255,.14);padding:12px 6px 0;display:flex;flex-direction:column;gap:8px}
.side-user{font-size:13px;line-height:1.3}
.side-user span{display:block;color:rgba(255,255,255,.6);font-size:12px}
.side-btn{display:inline-flex;align-items:center;gap:7px;background:rgba(255,255,255,.1);color:#fff;border:none;border-radius:8px;padding:7px 10px;font-size:13px;cursor:pointer;align-self:flex-start}
.side-btn:hover{background:rgba(255,255,255,.18)}
.main{min-width:0}
.page{max-width:1120px;margin:0 auto;padding:28px 28px 80px}
.banner{font-size:13px;padding:9px 20px;text-align:center;border-bottom:1px solid var(--line)}
.banner.err{background:var(--red-bg);color:var(--red)}
.banner.warn{background:var(--amber-bg);color:var(--amber)}

@media (max-width: 860px){
  .shell{grid-template-columns:1fr;background:var(--paper)}
  .side{position:sticky;top:0;z-index:10;height:auto;flex-direction:row;align-items:center;padding:8px 10px;gap:6px;overflow-x:auto}
  .brand{padding:0 6px 0 2px}
  .brand small,.brand b{display:none}
  .nav{flex-direction:row}
  .nav a{padding:7px 10px;white-space:nowrap;font-size:13.5px}
  .nav a svg{display:none}
  .side-foot{display:none}
  .page{padding:18px 14px 70px}
  .hide-sm{display:none !important}
}

/* ---- page header ---- */
.ph{display:flex;align-items:flex-end;justify-content:space-between;gap:14px;flex-wrap:wrap;margin-bottom:20px}
.ph h1{margin:0;font-size:25px;font-weight:800;letter-spacing:-.2px}
.ph p{margin:4px 0 0;color:var(--muted);font-size:14px}
.ph .actions{display:flex;gap:8px;flex-wrap:wrap}
.crumbs{display:flex;align-items:center;gap:6px;font-size:13px;color:var(--muted);margin-bottom:10px;flex-wrap:wrap}
.crumbs a{color:var(--brand-dark);text-decoration:none;font-weight:600}
.crumbs a:hover{text-decoration:underline}

/* ---- building blocks ---- */
.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:18px}
.card.flush{padding:0;overflow:hidden}
.card-h{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:14px;flex-wrap:wrap}
.card-h h2{margin:0;font-size:15.5px;font-weight:800}
.card-h .sub{color:var(--muted);font-size:12.5px;font-weight:500;margin-top:2px}
.grid{display:grid;gap:14px}
.g2{grid-template-columns:repeat(2,minmax(0,1fr))}
.g3{grid-template-columns:repeat(3,minmax(0,1fr))}
.g4{grid-template-columns:repeat(4,minmax(0,1fr))}
.g-main{grid-template-columns:minmax(0,1.7fr) minmax(0,1fr)}
@media (max-width: 980px){ .g4{grid-template-columns:repeat(2,minmax(0,1fr))} .g-main,.g3{grid-template-columns:1fr} }
@media (max-width: 560px){ .g2{grid-template-columns:1fr} }
.stack{display:flex;flex-direction:column;gap:14px}
.row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.spacer{flex:1}
.section-t{font-size:12.5px;font-weight:800;color:var(--brand-dark);text-transform:uppercase;letter-spacing:.6px;margin:6px 2px 10px}
.muted{color:var(--muted)}
.small{font-size:12.5px}
.empty{background:var(--card);border:1px dashed var(--line);border-radius:12px;padding:30px 20px;text-align:center;color:var(--muted);font-size:14px}
.note{border-radius:9px;padding:10px 12px;font-size:13px;line-height:1.5}
.note.green{background:var(--green-bg);color:var(--green)}
.note.amber{background:var(--amber-bg);color:var(--amber)}
.note.red{background:var(--red-bg);color:var(--red)}
.note.tint{background:var(--tint);color:var(--brand-dark);border:1px solid #EBDDD3}

/* stat tiles */
.stat{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:16px;display:flex;flex-direction:column;gap:4px;text-align:left;font:inherit;color:inherit}
button.stat{cursor:pointer}
button.stat:hover{border-color:var(--brand)}
.stat .k{display:flex;align-items:center;gap:7px;color:var(--muted);font-size:12.5px;font-weight:600}
.stat .v{font-size:30px;font-weight:800;line-height:1.1;font-variant-numeric:tabular-nums;letter-spacing:-.5px}
.stat .d{color:var(--muted);font-size:12px}

/* buttons */
.btn{display:inline-flex;align-items:center;gap:7px;font-size:14px;font-weight:600;border:1px solid transparent;border-radius:9px;padding:8px 14px;cursor:pointer;text-decoration:none;line-height:1.3;white-space:nowrap}
.btn:disabled{opacity:.5;cursor:not-allowed}
.btn.primary{background:var(--brand);color:#fff}
.btn.primary:hover:not(:disabled){background:var(--brand-dark)}
.btn.ghost{background:#fff;color:var(--brand-dark);border-color:var(--line)}
.btn.ghost:hover:not(:disabled){border-color:var(--brand)}
.btn.success{background:var(--green);color:#fff}
.btn.danger{background:var(--red);color:#fff}
.btn.sm{font-size:13px;padding:6px 10px}
.link{display:inline-flex;align-items:center;gap:5px;background:none;border:none;cursor:pointer;color:var(--brand-dark);font-size:13.5px;font-weight:600;padding:0}
.link:hover{text-decoration:underline}
.link.red{color:var(--red)}

/* form fields */
.field{display:block}
.field>span{display:block;font-size:12px;font-weight:700;color:var(--brand-dark);margin-bottom:5px}
.input{width:100%;padding:9px 11px;font-size:14px;border:1px solid var(--line);border-radius:9px;background:#fff;color:var(--ink);font-family:var(--sans)}
.input:focus{outline:2px solid rgba(166,109,86,.35);border-color:var(--brand)}
textarea.input{min-height:78px;resize:vertical}
.input.mono{font-family:var(--mono)}
.fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px}

/* chips + badges */
.chips{display:flex;flex-wrap:wrap;gap:5px}
.chip{display:inline-flex;align-items:center;gap:5px;background:var(--tint);border:1px solid #EBDDD3;color:var(--espresso);border-radius:7px;padding:2px 8px;font-size:12px;font-weight:600;line-height:1.5;white-space:nowrap}
.chip i{font-style:normal;color:var(--brand-dark);font-weight:500;opacity:.85}
.badge{display:inline-flex;align-items:center;gap:5px;border-radius:99px;padding:3px 9px;font-size:11.5px;font-weight:800;letter-spacing:.3px;white-space:nowrap}
.badge.amber{background:var(--amber-bg);color:var(--amber)}
.badge.green{background:var(--green-bg);color:var(--green)}
.badge.brown{background:var(--tint);color:var(--brand-dark);border:1px solid #E5D3C6}
.badge.blue{background:var(--blue-bg);color:var(--blue)}
.badge.gray{background:#EFEEEA;color:#55585E}
.new-pill{background:#F5B84B;color:#4A2E00;border-radius:99px;font-size:10.5px;font-weight:800;padding:1px 7px;letter-spacing:.3px}

/* tables */
.tbl{width:100%;border-collapse:collapse;font-size:13.5px}
.tbl th{text-align:left;font-size:11.5px;text-transform:uppercase;letter-spacing:.5px;color:var(--muted);font-weight:700;padding:10px 14px;border-bottom:1px solid var(--line);background:#FBFAF7;white-space:nowrap}
.tbl td{padding:11px 14px;border-bottom:1px solid var(--line2);vertical-align:top}
.tbl tr:last-child td{border-bottom:none}
.tbl tr.click{cursor:pointer}
.tbl tr.click:hover td{background:#FCFAF8}
.tbl td.r,.tbl th.r{text-align:right}
.tbl .strong{font-weight:700}
.tbl-wrap{overflow-x:auto}
@media (max-width: 700px){
  .tbl.cards thead{display:none}
  .tbl.cards, .tbl.cards tbody, .tbl.cards tr, .tbl.cards td{display:block;width:100%}
  .tbl.cards tr{padding:10px 14px;border-bottom:1px solid var(--line2)}
  .tbl.cards td{padding:3px 0;border:none}
  .tbl.cards td.r{text-align:left}
}

/* toolbar + segmented control + tabs */
.toolbar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:14px}
.toolbar .input{width:auto;min-width:150px}
.search{position:relative;flex:1 1 240px;max-width:420px}
.search svg{position:absolute;left:11px;top:11px;color:var(--muted)}
.search .input{padding-left:34px;width:100%}
.seg{display:inline-flex;max-width:100%;overflow-x:auto;background:#EFEDE7;border-radius:9px;padding:3px;gap:2px}
.seg button{white-space:nowrap;border:none;background:none;padding:5px 11px;border-radius:7px;font-size:13px;font-weight:600;color:var(--muted);cursor:pointer}
.seg button.on{background:#fff;color:var(--ink);box-shadow:0 1px 2px rgba(0,0,0,.08)}
.tabs{display:flex;gap:4px;border-bottom:1px solid var(--line);margin-bottom:18px;overflow-x:auto}
.tabs a{padding:9px 12px;text-decoration:none;color:var(--muted);font-weight:600;font-size:14px;border-bottom:2px solid transparent;margin-bottom:-1px;white-space:nowrap;display:inline-flex;gap:7px;align-items:center}
.tabs a.on{color:var(--ink);border-bottom-color:var(--brand)}
.tabs .count{background:#EFEDE7;border-radius:99px;font-size:11.5px;padding:0 7px;font-weight:800;color:var(--ink)}

/* list rows (jobs, invoices) */
.rows{display:flex;flex-direction:column}
.rowlink{display:flex;align-items:center;gap:12px;padding:12px 16px;border-bottom:1px solid var(--line2);text-decoration:none;color:inherit;background:#fff;border-left:none;border-right:none;border-top:none;width:100%;text-align:left;font:inherit;cursor:pointer}
.rowlink:last-child{border-bottom:none}
.rowlink:hover{background:#FCFAF8}
.rowlink .main-c{min-width:0;flex:1}
.rowlink .t{font-weight:700;font-size:14.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rowlink .s{color:var(--muted);font-size:12.5px;margin-top:3px}

/* service toggles in the job form */
.svc{background:#fff;border:1px solid var(--line);border-radius:12px;margin-bottom:10px;overflow:hidden}
.svc.on{border-color:var(--brand)}
.svc-h{width:100%;display:flex;align-items:center;gap:12px;padding:13px 16px;background:transparent;border:none;cursor:pointer;text-align:left}
.svc.on .svc-h{background:var(--tint)}
.svc-h .ic{color:var(--muted)} .svc.on .svc-h .ic{color:var(--brand)}
.svc-h b{font-size:15px} .svc-h small{display:block;color:var(--muted);font-size:12.5px;margin-top:1px}
.switch{width:40px;height:22px;border-radius:99px;background:#D7D5CD;position:relative;flex-shrink:0;transition:background .15s}
.switch::after{content:"";position:absolute;top:2px;left:2px;width:18px;height:18px;border-radius:99px;background:#fff;transition:left .15s}
.svc.on .switch{background:var(--brand)} .svc.on .switch::after{left:20px}
.svc-b{padding:6px 16px 16px;display:flex;flex-direction:column;gap:12px}
.choice{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px}
.choice button{text-align:left;border:1px solid var(--line);background:#fff;border-radius:10px;padding:10px 12px;cursor:pointer;font-size:13.5px}
.choice button b{display:block;font-size:14px}
.choice button.on{border-color:var(--brand);background:var(--tint);box-shadow:inset 0 0 0 1px var(--brand)}

/* detail lists */
.kv{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px 22px}
.kv div{display:flex;justify-content:space-between;gap:10px;font-size:13.5px;padding:4px 0;border-bottom:1px dashed var(--line2)}
.kv span{color:var(--muted)} .kv b{font-weight:700;text-align:right;font-variant-numeric:tabular-nums}
.svc-block{padding:14px 0;border-top:1px solid var(--line2)}
.svc-block:first-child{border-top:none;padding-top:0}
.svc-block h3{margin:0 0 9px;font-size:14.5px;display:flex;align-items:center;gap:8px}
.info-l{font-size:11.5px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.5px;display:flex;align-items:center;gap:5px}
.info-v{font-size:14px;margin-top:4px;white-space:pre-wrap}
.trail{font-size:12.5px;color:var(--muted);display:flex;flex-direction:column;gap:6px}
.trail div{display:flex;gap:8px;align-items:baseline}
.trail b{color:var(--ink);font-weight:600}

/* charts */
.chart{position:relative}
.chart svg{display:block;width:100%;height:auto;overflow:visible}
.chart .bar{fill:var(--chart)}
.chart .bar.hl{fill:#8E4A2C}
.chart .grid-l{stroke:var(--line2);stroke-width:1}
.chart .axis-t{fill:var(--muted);font-size:11px;font-family:var(--sans)}
.chart .val-t{fill:var(--ink);font-size:11px;font-weight:700;font-family:var(--sans)}
.tip{position:absolute;pointer-events:none;background:#fff;border:1px solid var(--line);box-shadow:0 6px 18px rgba(0,0,0,.1);border-radius:9px;padding:7px 10px;font-size:12px;white-space:nowrap;transform:translate(-50%,-100%);z-index:3}
.tip b{display:block;font-size:14px;font-variant-numeric:tabular-nums}
.hbar{display:grid;grid-template-columns:minmax(110px,max-content) 1fr 44px;gap:6px 10px;align-items:center;font-size:13px}
.hbar .track{height:12px;background:#F1EFE9;border-radius:3px;overflow:hidden}
.hbar .fill{height:100%;background:var(--chart);border-radius:0 4px 4px 0}
.hbar .n{text-align:right;font-weight:700;font-variant-numeric:tabular-nums}

/* modal */
.overlay{position:fixed;inset:0;background:rgba(20,24,28,.45);display:flex;align-items:flex-start;justify-content:center;padding:20px;z-index:30;overflow-y:auto}
.modal{background:#fff;border-radius:14px;width:100%;max-width:480px;padding:22px;margin-top:6vh;box-shadow:0 24px 60px rgba(0,0,0,.3);display:flex;flex-direction:column;gap:12px}
.modal.wide{max-width:620px}
.modal-h{display:flex;justify-content:space-between;align-items:center;gap:10px}
.modal-h h2{margin:0;font-size:18px;font-weight:800}
.x{background:none;border:none;cursor:pointer;color:var(--muted);padding:2px}

/* gate screens (sign in etc.) */
.gate{min-height:100vh;background:var(--espresso);display:flex;align-items:center;justify-content:center;padding:20px}
.gate-card{width:100%;max-width:400px;background:#fff;border-radius:14px;padding:32px;box-shadow:0 20px 50px rgba(0,0,0,.25)}
.gate-card p{color:var(--muted);font-size:14px;line-height:1.5;margin:0 0 16px}

/* checkboxes */
.cb{width:17px;height:17px;accent-color:var(--brand);cursor:pointer}
.drop{border:1.5px dashed var(--line);border-radius:10px;padding:14px;text-align:center;font-size:13px;color:var(--muted);cursor:pointer;background:#FCFBF8}
.drop:hover{border-color:var(--brand)}
.drop.has{border-style:solid;color:var(--ink);text-align:left}
`;
