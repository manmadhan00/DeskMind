// DeskMind triage agent: classify -> prioritise -> retrieve -> draft -> decide (auto vs human).
// Every step is deterministic and explainable; an LLM (Ollama) is an optional polish layer.
const training = require("../data/training.json");
const kb = require("../data/kb.json");

const STOP = new Set("a an the is are was were be been i me my we our you your it its this that to of in on for and or but with at by from as can could would will please hi hello thanks thank have has had do does did not no so just".split(" "));
const stem = (w) => (w.length > 5 ? w.replace(/(ing|ed|es|s)$/, "") : w.length > 3 ? w.replace(/s$/, "") : w);
const tokenize = (t) => String(t || "").toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w.length > 1 && !STOP.has(w)).map(stem);
const bigrams = (toks) => toks.slice(1).map((w, i) => `${toks[i]}_${w}`);
const features = (t) => { const k = tokenize(t); return [...k, ...bigrams(k)]; };

// ---------- 1. Multinomial Naive Bayes with online learning ----------
class NaiveBayes {
  constructor() { this.docs = {}; this.words = {}; this.totals = {}; this.vocab = new Set(); this.n = 0; }
  learn(text, label, weight = 1) {
    this.docs[label] = (this.docs[label] || 0) + weight; this.n += weight;
    this.words[label] = this.words[label] || {};
    for (const f of features(text)) {
      this.words[label][f] = (this.words[label][f] || 0) + weight;
      this.totals[label] = (this.totals[label] || 0) + weight; this.vocab.add(f);
    }
  }
  predict(text) {
    const fs = features(text), V = this.vocab.size, scores = {};
    for (const c of Object.keys(this.docs)) {
      let s = Math.log(this.docs[c] / this.n);
      for (const f of fs) s += Math.log(((this.words[c][f] || 0) + 1) / (this.totals[c] + V));
      scores[c] = s;
    }
    const max = Math.max(...Object.values(scores));
    const exp = Object.fromEntries(Object.entries(scores).map(([c, s]) => [c, Math.exp(s - max)]));
    const z = Object.values(exp).reduce((a, b) => a + b, 0);
    const probs = Object.fromEntries(Object.entries(exp).map(([c, v]) => [c, +(v / z).toFixed(3)]).sort((a, b) => b[1] - a[1]));
    const [label, p] = Object.entries(probs)[0];
    // evidence: words that pushed the winning class the most
    const evidence = [...new Set(tokenize(text))].map((w) => [w, Math.log(((this.words[label][w] || 0) + 1) / (this.totals[label] + V)) -
      Math.max(...Object.keys(this.docs).filter((c) => c !== label).map((c) => Math.log(((this.words[c][w] || 0) + 1) / (this.totals[c] + V))))])
      .filter(([, d]) => d > 0.4).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([w]) => w);
    return { label, confidence: p, probs, evidence };
  }
}

// ---------- 2. Priority rules (explainable) ----------
const RULES = [
  { re: /\b(down|outage|whole team|all users|production|cannot work|stopped working)\b/, pts: 35, why: "service impact" },
  { re: /\b(urgent|asap|immediately|emergency|critical)\b/, pts: 25, why: "urgency words" },
  { re: /\b(charged twice|deducted|double charge|duplicate charge|fraud)\b/, pts: 20, why: "money at risk" },
  { re: /\b(locked|cannot sign in|can't log ?in|cannot log ?in)\b/, pts: 15, why: "user blocked" },
  { re: /\b(angry|worst|terrible|disappointed|unacceptable|frustrated)\b/, pts: 15, why: "negative sentiment" },
  { re: /\b(week late|days late|no update|still not)\b/, pts: 10, why: "delay" },
];
function prioritise(text, tier = "standard") {
  const t = String(text).toLowerCase(); let score = 10; const reasons = [];
  for (const r of RULES) if (r.re.test(t)) { score += r.pts; reasons.push(`${r.why} (+${r.pts})`); }
  if (tier === "enterprise") { score += 15; reasons.push("enterprise customer (+15)"); }
  if ((t.match(/!/g) || []).length >= 2) { score += 5; reasons.push("exclamation marks (+5)"); }
  const priority = score >= 60 ? "P1" : score >= 40 ? "P2" : score >= 25 ? "P3" : "P4";
  const slaHours = { P1: 2, P2: 8, P3: 24, P4: 72 }[priority];
  return { priority, score, reasons, slaHours };
}

// ---------- 3. TF-IDF retrieval over the knowledge base ----------
const kbDocs = kb.map((a) => ({ ...a, toks: tokenize(`${a.title} ${a.title} ${a.body}`) }));
const df = {}; kbDocs.forEach((d) => new Set(d.toks).forEach((w) => (df[w] = (df[w] || 0) + 1)));
const idf = (w) => Math.log((kbDocs.length + 1) / ((df[w] || 0) + 1)) + 1;
const vec = (toks) => { const v = {}; toks.forEach((w) => (v[w] = (v[w] || 0) + 1)); for (const w in v) v[w] *= idf(w); return v; };
const cos = (a, b) => { let d = 0, na = 0, nb = 0; for (const w in a) { na += a[w] ** 2; if (b[w]) d += a[w] * b[w]; } for (const w in b) nb += b[w] ** 2; return d / (Math.sqrt(na * nb) || 1); };
kbDocs.forEach((d) => (d.v = vec(d.toks)));
function retrieve(text, category, k = 2) {
  const q = vec(tokenize(text));
  return kbDocs.map((d) => ({ id: d.id, title: d.title, body: d.body, score: +(cos(q, d.v) + (d.category === category ? 0.08 : 0)).toFixed(3) }))
    .sort((a, b) => b.score - a.score).slice(0, k).filter((d) => d.score > 0.12);
}

// ---------- 4. Draft reply ----------
const OPEN = { billing: "Thanks for flagging this billing issue.", technical: "Sorry about the trouble with the product.", account: "Happy to help you get back into your account.", shipping: "Sorry your order hasn't reached you as expected.", feature: "Thank you for the suggestion." };
function draft(name, category, pr, docs) {
  const first = (name || "there").split(" ")[0];
  const lines = [`Hi ${first},`, "", OPEN[category] || "Thanks for reaching out."];
  if (docs[0]) lines.push("", docs[0].body);
  lines.push("", pr.priority === "P1" || pr.priority === "P2"
    ? `I've marked this as ${pr.priority} — our team will update you within ${pr.slaHours} hours.`
    : "If this doesn't solve it, just reply here and we'll take it forward.");
  lines.push("", "Regards,", "DeskMind Support");
  return lines.join("\n");
}

// ---------- 5. The agent ----------
class TriageAgent {
  constructor({ threshold = 0.6 } = {}) {
    this.threshold = threshold; this.nb = new NaiveBayes();
    for (const [c, ex] of Object.entries(training)) ex.forEach((e) => this.nb.learn(e, c));
    this.corrections = 0;
  }
  learnCorrection(text, label) { this.nb.learn(text, label, 2); this.corrections++; }
  async run({ subject = "", body = "", customerName = "", tier = "standard" }, { llm } = {}) {
    const text = `${subject}. ${body}`; const trace = []; const t0 = Date.now();
    const cls = this.nb.predict(text);
    trace.push({ step: "classify", detail: `${cls.label} (${Math.round(cls.confidence * 100)}%) · evidence: ${cls.evidence.join(", ") || "none"}` });
    const pr = prioritise(text, tier);
    trace.push({ step: "prioritise", detail: `${pr.priority} score ${pr.score} · ${pr.reasons.join("; ") || "no risk signals"}` });
    const docs = retrieve(text, cls.label);
    trace.push({ step: "retrieve", detail: docs.length ? docs.map((d) => `${d.id} (${d.score})`).join(", ") : "no confident article" });
    let reply = draft(customerName, cls.label, pr, docs);
    if (llm) { try { const p = await llm.polish(reply, text); if (p) { reply = p; trace.push({ step: "llm", detail: "draft polished by local LLM" }); } } catch (e) { trace.push({ step: "llm", detail: `skipped: ${e.message}` }); } }
    const lowConf = cls.confidence < this.threshold;
    const routed = lowConf || pr.priority === "P1" ? "human" : "auto";
    trace.push({ step: "decide", detail: routed === "human" ? (lowConf ? "low confidence → human review" : "P1 → human must approve") : "confident → reply drafted for one-click send" });
    return { category: cls.label, confidence: cls.confidence, probs: cls.probs, evidence: cls.evidence, ...pr, kb: docs.map(({ id, title, score }) => ({ id, title, score })), draft: reply, routed, trace, ms: Date.now() - t0 };
  }
}

// ---------- optional local LLM (Ollama) ----------
function ollama(url = process.env.OLLAMA_URL, model = process.env.OLLAMA_MODEL || "llama3.2") {
  if (!url) return null;
  return { async polish(reply, ticket) {
    const r = await fetch(`${url}/api/generate`, { method: "POST", headers: { "content-type": "application/json" }, signal: AbortSignal.timeout(20000),
      body: JSON.stringify({ model, stream: false, prompt: `Rewrite this support reply to be warm and concise. Keep all facts. Ticket: ${ticket}\n\nReply:\n${reply}` }) });
    return (await r.json()).response?.trim();
  } };
}

module.exports = { TriageAgent, NaiveBayes, prioritise, retrieve, tokenize, ollama };
