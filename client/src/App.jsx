import React, { useState } from "react";
import { session } from "./api.js";
import Login from "./components/Login.jsx";
import CustomerPortal from "./components/CustomerPortal.jsx";
import AgentConsole from "./components/AgentConsole.jsx";
export default function App() {
  const [s, setS] = useState(session.get());
  if (!s) return <Login onLogin={(x) => { session.set(x); setS(x); }} />;
  return (<>
    <header><div className="logo">🧠 Desk<b>Mind</b></div><span className="tag">{s.user.role === "customer" ? "Help centre" : "AI agent console"}</span>
      <div className="me">{s.user.name} · {s.user.role}<button onClick={() => { session.clear(); setS(null); }}>Sign out</button></div></header>
    {s.user.role === "customer" ? <CustomerPortal user={s.user} /> : <AgentConsole user={s.user} />}
  </>);
}
