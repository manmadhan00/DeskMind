import React from "react";
export const Pri = ({ p }) => <span className={`pri ${p}`}>{p}</span>;
export const Cat = ({ c }) => <span className="cat">{c}</span>;
export const Status = ({ s }) => <span className={`st ${s}`}>{s}</span>;
export const ago = (d) => { const m = (Date.now() - new Date(d)) / 6e4; return m < 1 ? "just now" : m < 60 ? `${m | 0}m ago` : m < 1440 ? `${(m / 60) | 0}h ago` : `${(m / 1440) | 0}d ago`; };
export const sla = (d, status) => { if (!d || status === "resolved") return null; const h = (new Date(d) - Date.now()) / 36e5;
  return <span className={`sla ${h < 0 ? "late" : h < 2 ? "soon" : ""}`}>{h < 0 ? `SLA breached ${Math.abs(h).toFixed(0)}h` : `SLA ${h < 1 ? `${(h * 60) | 0}m` : `${h.toFixed(0)}h`} left`}</span>; };
