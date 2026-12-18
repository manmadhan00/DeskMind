import React, { useCallback, useEffect, useState } from "react";
import { api } from "../api.js"; import { useLive } from "../useLive.js"; import { Status, ago } from "./Badges.jsx";
export default function CustomerPortal() {
  const [list, setList] = useState([]); const [f, setF] = useState({ subject: "", body: "" }); const [msg, setMsg] = useState(""); const [open, setOpen] = useState(null); const [reply, setReply] = useState("");
  const load = useCallback(async () => { setList(await api("/tickets")); }, []);
  useEffect(() => { load(); }, [load]); useLive(load);
  useEffect(() => { if (open) api(`/tickets/${open._id}`).then(setOpen); }, [list]); // eslint-disable-line
  const submit = async (e) => { e.preventDefault(); try { const t = await api("/tickets", { method: "POST", body: f }); setMsg(`Ticket #${t.number} created — our team has it.`); setF({ subject: "", body: "" }); load(); } catch (er) { setMsg(er.message); } };
  return (
    <main className="cust">
      <form className="box" onSubmit={submit}><h2>How can we help?</h2>
        <input placeholder="Subject" value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} />
        <textarea rows="5" placeholder="Describe the problem" value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} />
        <button className="primary">Submit ticket</button>{msg && <div className="ok">{msg}</div>}</form>
      <section className="box"><h2>My tickets</h2>
        {list.map((t) => <div key={t._id} className="row" onClick={() => api(`/tickets/${t._id}`).then(setOpen)}><b>#{t.number}</b> {t.subject}<Status s={t.status} /><small>{ago(t.createdAt)}</small></div>)}
        {!list.length && <p className="mu">No tickets yet.</p>}
        {open && <div className="thread"><h3>#{open.number} {open.subject}</h3>
          {open.messages.filter((m) => m.from !== "system").map((m, i) => <div key={i} className={`msg ${m.from}`}><b>{m.author}</b><p>{m.text}</p></div>)}
          <form onSubmit={async (e) => { e.preventDefault(); if (!reply.trim()) return; setOpen(await api(`/tickets/${open._id}/messages`, { method: "POST", body: { text: reply } })); setReply(""); }}>
            <input placeholder="Reply…" value={reply} onChange={(e) => setReply(e.target.value)} /></form></div>}
      </section>
    </main>);
}
