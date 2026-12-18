// Held-out evaluation: tickets written separately from the training phrases.
const { TriageAgent } = require("./triage");
const set = require("../data/eval.json");
(async () => {
  const a = new TriageAgent(); let c = 0, p = 0, auto = 0, autoOk = 0; const conf = {};
  for (const x of set) {
    const r = await a.run({ body: x.t });
    const ok = r.category === x.c; c += ok; p += r.priority === x.p;
    if (r.routed === "auto") { auto++; autoOk += ok; }
    conf[`${x.c}->${r.category}`] = (conf[`${x.c}->${r.category}`] || 0) + 1;
    if (!ok) console.log(`  miss: "${x.t}" -> ${r.category} (${r.confidence})`);
  }
  const pct = (a, b) => `${a}/${b} (${Math.round((100 * a) / b)}%)`;
  console.log(`category accuracy : ${pct(c, set.length)}`);
  console.log(`priority accuracy : ${pct(p, set.length)}`);
  console.log(`auto-routed       : ${auto}, correct when auto-routed ${pct(autoOk, auto)}`);
  console.log(`sent to a human   : ${set.length - auto}`);
})();
