const test = require("node:test"); const assert = require("node:assert"); const request = require("supertest");
const { connect, disconnect } = require("../src/db"); const { createApp } = require("../src/app"); const { seed } = require("../src/seed");
let app, cust, agentTok;
test.before(async () => { delete process.env.MONGO_URI; await connect(); app = createApp(); await seed(app.locals.agent);
  cust = (await request(app).post("/api/auth/login").send({ email: "customer@deskmind.dev", password: "demo1234" })).body.token;
  agentTok = (await request(app).post("/api/auth/login").send({ email: "agent@deskmind.dev", password: "demo1234" })).body.token; });
test.after(disconnect);
test("rejects bad login and unauthenticated access", async () => {
  assert.equal((await request(app).post("/api/auth/login").send({ email: "customer@deskmind.dev", password: "x" })).status, 401);
  assert.equal((await request(app).get("/api/tickets")).status, 401);
});
test("customer creates a ticket; AI fields are hidden from the customer", async () => {
  const r = await request(app).post("/api/tickets").set("Authorization", `Bearer ${cust}`).send({ subject: "Refund", body: "I was charged twice for my plan" });
  assert.equal(r.status, 201); assert.equal(r.body.ai, undefined);
  const full = await request(app).get(`/api/tickets/${r.body._id}`).set("Authorization", `Bearer ${agentTok}`);
  assert.equal(full.body.ai.category, "billing");
});
test("customers cannot use agent endpoints", async () => {
  assert.equal((await request(app).get("/api/tickets/stats").set("Authorization", `Bearer ${cust}`)).status, 403);
});
test("agent override is recorded and counted", async () => {
  const list = (await request(app).get("/api/tickets").set("Authorization", `Bearer ${agentTok}`)).body;
  const t = list.find((x) => x.category !== "feature");
  const r = await request(app).patch(`/api/tickets/${t._id}`).set("Authorization", `Bearer ${agentTok}`).send({ category: "feature" });
  assert.equal(r.body.overridden, true);
  const s = (await request(app).get("/api/tickets/stats").set("Authorization", `Bearer ${agentTok}`)).body;
  assert.equal(s.corrections, 1);
});
