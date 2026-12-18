const r = require("express").Router();
const bcrypt = require("bcryptjs");
const { User } = require("../models");
const { sign, auth } = require("../middleware/auth");
const pub = (u) => ({ id: u._id, name: u.name, email: u.email, role: u.role, tier: u.tier });
r.post("/register", async (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name || !/^\S+@\S+\.\S+$/.test(email || "") || (password || "").length < 8) return res.status(400).json({ error: "Name, valid email and 8+ character password required" });
  if (await User.findOne({ email })) return res.status(409).json({ error: "Email already registered" });
  const u = await User.create({ name, email, passwordHash: await bcrypt.hash(password, 10) });
  res.status(201).json({ token: sign(u), user: pub(u) });
});
r.post("/login", async (req, res) => {
  const u = await User.findOne({ email: String(req.body?.email || "").toLowerCase() });
  if (!u || !(await bcrypt.compare(req.body?.password || "", u.passwordHash))) return res.status(401).json({ error: "Wrong email or password" });
  res.json({ token: sign(u), user: pub(u) });
});
r.get("/me", auth, async (req, res) => { const u = await User.findById(req.user.id); u ? res.json(pub(u)) : res.status(404).end(); });
module.exports = r;
