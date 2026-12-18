const jwt = require("jsonwebtoken");
const SECRET = process.env.JWT_SECRET || "dev-only-change-me";
const sign = (u) => jwt.sign({ id: u._id, role: u.role, name: u.name }, SECRET, { expiresIn: "8h" });
function auth(req, res, next) {
  const h = req.headers.authorization || "";
  try { req.user = jwt.verify(h.replace(/^Bearer /, ""), SECRET); next(); } catch { res.status(401).json({ error: "Please sign in" }); }
}
const role = (...roles) => (req, res, next) => roles.includes(req.user.role) ? next() : res.status(403).json({ error: "Not allowed" });
module.exports = { sign, auth, role, SECRET };
