const r = require("express").Router();
const { Ticket, User, nextNumber } = require("../models");
const { auth, role } = require("../middleware/auth");
const staff = role("agent", "admin");
const isStaff = (u) => u.role !== "customer";

module.exports = (agent, io, llm) => {
  const emit = (ev, t) => io?.emit(ev, { id: t._id, number: t.number });
  const triage = async (t, tier) => {
    const ai = await agent.run({ subject: t.subject, body: t.body, customerName: t.customerName, tier }, { llm });
    t.ai = ai; if (!t.overridden) { t.category = ai.category; t.priority = ai.priority; }
    t.dueAt = new Date(Date.now() + ai.slaHours * 36e5);
    return t;
  };
  r.use(auth);

  r.post("/", async (req, res) => {
    const { subject, body } = req.body || {};
    if (!subject?.trim() || !body?.trim()) return res.status(400).json({ error: "Subject and description are required" });
    const u = await User.findById(req.user.id);
    const t = new Ticket({ number: await nextNumber(), subject: subject.trim().slice(0, 140), body: body.trim().slice(0, 4000), customer: u._id, customerName: u.name,
      messages: [{ from: "customer", author: u.name, text: body.trim() }] });
    await triage(t, u.tier); await t.save(); emit("ticket:new", t);
    res.status(201).json(isStaff(req.user) ? t : { number: t.number, status: t.status, _id: t._id });
  });

  r.get("/", async (req, res) => {
    const q = {}; const { status, category, priority, search, routed } = req.query;
    if (!isStaff(req.user)) q.customer = req.user.id;
    if (status) q.status = status; if (category) q.category = category; if (priority) q.priority = priority;
    if (routed) q["ai.routed"] = routed;
    if (search) q.$or = [{ subject: new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i") }, { customerName: new RegExp(search, "i") }];
    const list = await Ticket.find(q).sort({ priority: 1, createdAt: -1 }).limit(200).lean();
    res.json(isStaff(req.user) ? list : list.map(({ ai, ...t }) => t));
  });

  r.get("/stats", staff, async (req, res) => {
    const all = await Ticket.find().lean(); const open = all.filter((t) => t.status !== "resolved");
    const by = (k) => all.reduce((m, t) => ((m[t[k]] = (m[t[k]] || 0) + 1), m), {});
    res.json({ total: all.length, open: open.length, p1: open.filter((t) => t.priority === "P1").length,
      breaching: open.filter((t) => t.dueAt && new Date(t.dueAt) < Date.now()).length,
      autoRate: all.length ? Math.round((100 * all.filter((t) => t.ai?.routed === "auto").length) / all.length) : 0,
      aiAgreement: all.length ? Math.round((100 * all.filter((t) => !t.overridden).length) / all.length) : 100,
      corrections: agent.corrections, byCategory: by("category"), byPriority: by("priority") });
  });

  r.get("/:id", async (req, res) => {
    const t = await Ticket.findById(req.params.id).lean();
    if (!t || (!isStaff(req.user) && String(t.customer) !== req.user.id)) return res.status(404).json({ error: "Ticket not found" });
    if (!isStaff(req.user)) delete t.ai; res.json(t);
  });

  r.post("/:id/messages", async (req, res) => {
    const t = await Ticket.findById(req.params.id); const text = (req.body?.text || "").trim();
    if (!t || (!isStaff(req.user) && String(t.customer) !== req.user.id)) return res.status(404).json({ error: "Ticket not found" });
    if (!text) return res.status(400).json({ error: "Message is empty" });
    t.messages.push({ from: isStaff(req.user) ? "agent" : "customer", author: req.user.name, text });
    t.status = isStaff(req.user) ? "pending" : "open"; if (isStaff(req.user)) t.assignee = t.assignee || req.user.name;
    await t.save(); emit("ticket:update", t); res.json(t);
  });

  // Human-in-the-loop: agent overrides teach the classifier
  r.patch("/:id", staff, async (req, res) => {
    const t = await Ticket.findById(req.params.id); if (!t) return res.status(404).json({ error: "Ticket not found" });
    const { status, category, priority, assignee } = req.body || {};
    if (category && category !== t.ai?.category) { agent.learnCorrection(`${t.subject}. ${t.body}`, category); t.overridden = true;
      t.messages.push({ from: "system", author: req.user.name, text: `Category corrected ${t.ai?.category} → ${category}; agent retrained` }); }
    if (priority && priority !== t.priority) { t.overridden = true; t.messages.push({ from: "system", author: req.user.name, text: `Priority set to ${priority}` }); }
    if (status && status !== t.status) t.messages.push({ from: "system", author: req.user.name, text: `Status → ${status}` });
    Object.assign(t, Object.fromEntries(Object.entries({ status, category, priority, assignee }).filter(([, v]) => v)));
    await t.save(); emit("ticket:update", t); res.json(t);
  });

  r.post("/:id/rerun", staff, async (req, res) => {
    const t = await Ticket.findById(req.params.id).populate("customer"); if (!t) return res.status(404).json({ error: "Ticket not found" });
    const wasOverridden = t.overridden; t.overridden = false; await triage(t, t.customer?.tier); t.overridden = wasOverridden;
    t.depopulate("customer"); await t.save(); emit("ticket:update", t); res.json(t);
  });
  return r;
};
