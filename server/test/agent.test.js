const test = require("node:test"); const assert = require("node:assert");
const { TriageAgent, prioritise, retrieve } = require("../src/agent/triage");
test("classifies a billing ticket with evidence", async () => {
  const r = await new TriageAgent().run({ body: "I was charged twice, please refund the duplicate payment" });
  assert.equal(r.category, "billing"); assert.ok(r.evidence.length > 0); assert.ok(r.trace.length >= 4);
});
test("outage with urgency becomes P1 and goes to a human", async () => {
  const r = await new TriageAgent().run({ body: "URGENT the website is down for our whole team" });
  assert.equal(r.priority, "P1"); assert.equal(r.routed, "human");
});
test("priority rules explain themselves", () => {
  const p = prioritise("my account is locked, urgent", "enterprise");
  assert.ok(p.reasons.some((x) => x.includes("urgency"))); assert.ok(p.score >= 60);
});
test("retrieval returns the matching knowledge article", () => {
  assert.equal(retrieve("password reset email never arrives", "account")[0].id, "KB-301");
});
test("human correction retrains the classifier", async () => {
  const a = new TriageAgent(); const text = "the quantum flux widget glows purple";
  for (let i = 0; i < 3; i++) a.learnCorrection(text, "shipping");
  assert.equal((await a.run({ body: text })).category, "shipping");
});
