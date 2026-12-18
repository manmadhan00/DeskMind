import React, { useState } from "react";
import { api } from "../api.js";
export default function Login({ onLogin }) {
  const [f, setF] = useState({ email: "", password: "", name: "" }); const [mode, setMode] = useState("login"); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const go = async (body = f) => { setBusy(true); setErr(""); try { onLogin(await api(`/auth/${mode === "login" ? "login" : "register"}`, { method: "POST", body })); } catch (e) { setErr(e.message); } setBusy(false); };
  const demo = (who) => go({ email: `${who}@deskmind.dev`, password: "demo1234" });
  return (
    <div className="login">
      <section className="pitch"><h1>🧠 DeskMind</h1><p>An AI helpdesk where an agent triages every ticket the moment it arrives.</p>
        <ul><li>Classifies the issue and shows the words behind its decision</li><li>Sets priority and SLA with explainable rules</li>
          <li>Finds the right help article and drafts the reply</li><li>Sends unsure or critical tickets to a human, and learns from corrections</li></ul></section>
      <form className="box" onSubmit={(e) => { e.preventDefault(); go(); }}>
        <h2>{mode === "login" ? "Sign in" : "Create customer account"}</h2>
        {mode === "register" && <input placeholder="Full name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />}
        <input placeholder="Email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        <input type="password" placeholder="Password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
        {err && <div className="err">{err}</div>}
        <button className="primary" disabled={busy}>{mode === "login" ? "Sign in" : "Create account"}</button>
        <a href="#" onClick={(e) => { e.preventDefault(); setMode(mode === "login" ? "register" : "login"); }}>{mode === "login" ? "New customer? Create an account" : "Have an account? Sign in"}</a>
        <div className="demo"><span>Try the demo as</span><button type="button" onClick={() => demo("agent")}>Support agent</button><button type="button" onClick={() => demo("customer")}>Customer</button></div>
      </form>
    </div>);
}
