import React, { useCallback, useEffect, useState } from "react";
import { api } from "../api.js";
import { useLive } from "../useLive.js";
import { Pri, Cat, Status, ago, sla } from "./Badges.jsx";

const CATS = ["billing", "technical", "account", "shipping", "feature"];

function Kpis({ s }) {
  if (!s) return null;
  const k = [["Open tickets", s.open], ["P1 open", s.p1, s.p1 ? "red" : ""], ["SLA breached", s.breaching, s.breaching ? "red" : ""],
    ["Auto-handled by agent", `${s.autoRate}%`], ["AI agreement", `${s.aiAgreement}%`], ["Corrections learned", s.corrections]];
  return <div className="kpis">{k.map(([l, v, c]) => <div key={l}><b className={c}>{v}</b><span>{l}</span></div>)}</div>;
}

function AiPanel({ t, onChange }) {
  const [draft, setDraft] = useState(t.ai?.draft || "");
  const [busy, setBusy] = useState("");
  useEffect(() => setDraft(t.ai?.draft || ""), [t._id, t.ai?.draft]);
  const act = async (label, fn) => { setBusy(label); try { onChange(await fn()); } finally { setBusy(""); } };
  const ai = t.ai || {};
  return (
    <div className="detail">
      <div className="dh"><h2>#{t.number} {t.subject}</h2><Status s={t.status} /></div>
      <p className="mu">{t.customerName} · {ago(t.createdAt)} {sla(t.dueAt, t.status)}</p>
      <div className="thread">{t.messages.map((m, i) => <div key={i} className={`msg ${m.from}`}><b>{m.author}</b><p>{m.text}</p></div>)}</div>

      <div className="ai">
        <div className="aih">🤖 Agent analysis <span className={`route ${ai.routed}`}>{ai.routed === "auto" ? "auto-handled" : "needs human"}</span><small>{ai.ms} ms</small></div>
        <div className="grid2">
          <div><h4>Category</h4>
            {Object.entries(ai.probs || {}).map(([c, p]) => <div key={c} className="prob"><span>{c}</span><div className="bar"><i style={{ width: `${p * 100}%` }} /></div><b>{Math.round(p * 100)}%</b></div>)}
            <p className="mu">Evidence: {ai.evidence?.join(", ") || "—"}</p></div>
          <div><h4>Priority {ai.priority} · score {ai.score}</h4>
            <ul className="reasons">{(ai.reasons?.length ? ai.reasons : ["no risk signals"]).map((r) => <li key={r}>{r}</li>)}</ul>
            <h4>Knowledge base</h4>{ai.kb?.length ? ai.kb.map((k) => <div key={k.id} className="kb">{k.id} · {k.title} <small>{k.score}</small></div>) : <p className="mu">No confident article</p>}</div>
        </div>
        <details><summary>Reasoning trace ({ai.trace?.length} steps)</summary>{ai.trace?.map((s, i) => <div key={i} className="tr"><b>{s.step}</b> {s.detail}</div>)}</details>
        <h4>Drafted reply (edit before sending)</h4>
        <textarea rows="8" value={draft} onChange={(e) => setDraft(e.target.value)} />
        <div className="actions">
          <button className="primary" disabled={!!busy} onClick={() => act("send", () => api(`/tickets/${t._id}/messages`, { method: "POST", body: { text: draft } }))}>{busy === "send" ? "Sending…" : "Send reply"}</button>
          <button disabled={!!busy} onClick={() => act("rerun", () => api(`/tickets/${t._id}/rerun`, { method: "POST" }))}>↻ Re-run agent</button>
          <button disabled={!!busy || t.status === "resolved"} onClick={() => act("res", () => api(`/tickets/${t._id}`, { method: "PATCH", body: { status: "resolved" } }))}>✓ Resolve</button>
        </div>
        <div className="override"><span>Correct the agent:</span>
          <select value={t.category} onChange={(e) => act("cat", () => api(`/tickets/${t._id}`, { method: "PATCH", body: { category: e.target.value } }))}>{CATS.map((c) => <option key={c}>{c}</option>)}</select>
          <select value={t.priority} onChange={(e) => act("pri", () => api(`/tickets/${t._id}`, { method: "PATCH", body: { priority: e.target.value } }))}>{["P1", "P2", "P3", "P4"].map((p) => <option key={p}>{p}</option>)}</select>
          {t.overridden && <span className="tagx">human override</span>}
        </div>
      </div>
    </div>);
}

export default function AgentConsole() {
  const [list, setList] = useState([]); const [stats, setStats] = useState(null); const [sel, setSel] = useState(null);
  const [f, setF] = useState({ status: "", category: "", priority: "", routed: "", search: "" });
  const load = useCallback(async () => {
    const q = new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString();
    const [l, s] = await Promise.all([api(`/tickets${q ? `?${q}` : ""}`), api("/tickets/stats")]); setList(l); setStats(s);
  }, [f]);
  useEffect(() => { load(); }, [load]);
  const refreshSel = useCallback(async () => { await load(); setSel((cur) => cur); }, [load]);
  useLive(refreshSel);
  useEffect(() => { if (sel) api(`/tickets/${sel._id}`).then(setSel).catch(() => setSel(null)); }, [list]); // eslint-disable-line
  const sel_ = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <main>
      <Kpis s={stats} />
      <div className="filters">
        <input placeholder="Search subject or customer" value={f.search} onChange={sel_("search")} />
        <select value={f.status} onChange={sel_("status")}><option value="">All status</option><option>open</option><option>pending</option><option>resolved</option></select>
        <select value={f.category} onChange={sel_("category")}><option value="">All categories</option>{CATS.map((c) => <option key={c}>{c}</option>)}</select>
        <select value={f.priority} onChange={sel_("priority")}><option value="">All priorities</option>{["P1", "P2", "P3", "P4"].map((p) => <option key={p}>{p}</option>)}</select>
        <select value={f.routed} onChange={sel_("routed")}><option value="">Auto + human</option><option value="human">Needs human</option><option value="auto">Auto-handled</option></select>
      </div>
      <div className="split">
        <div className="queue">{list.map((t) => (
          <div key={t._id} className={`qi ${sel?._id === t._id ? "on" : ""}`} onClick={() => api(`/tickets/${t._id}`).then(setSel)}>
            <div className="qt"><Pri p={t.priority} /><b>#{t.number}</b><span className="sub">{t.subject}</span></div>
            <div className="qm"><Cat c={t.category} /><Status s={t.status} />{t.ai?.routed === "human" && <span className="hum">👤 human</span>}{sla(t.dueAt, t.status)}<small>{ago(t.createdAt)}</small></div>
          </div>))}{!list.length && <p className="mu pad">No tickets match.</p>}</div>
        {sel ? <AiPanel t={sel} onChange={(t) => { setSel(t); load(); }} /> : <div className="detail empty">Select a ticket to see what the agent decided and why.</div>}
      </div>
    </main>);
}
