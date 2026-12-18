const express = require("express"); const path = require("path"); const fs = require("fs");
const helmet = require("helmet"); const cors = require("cors"); const { rateLimit } = require("express-rate-limit");
const { TriageAgent, ollama } = require("./agent/triage");
function createApp(io) {
  const app = express(); const agent = new TriageAgent();
  app.use(helmet({ contentSecurityPolicy: false })); app.use(cors()); app.use(express.json({ limit: "100kb" }));
  app.use("/api/auth", rateLimit({ windowMs: 60_000, limit: 30 }), require("./routes/auth"));
  app.use("/api/tickets", require("./routes/tickets")(agent, io, ollama()));
  app.get("/api/health", (req, res) => res.json({ ok: true, llm: !!process.env.OLLAMA_URL }));
  const dist = path.join(__dirname, "../../client/dist");
  if (fs.existsSync(dist)) { app.use(express.static(dist)); app.get(/^(?!\/api).*/, (req, res) => res.sendFile(path.join(dist, "index.html"))); }
  app.use((err, req, res, next) => { console.error(err); res.status(500).json({ error: "Something went wrong" }); });
  app.locals.agent = agent; return app;
}
module.exports = { createApp };
