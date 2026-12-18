# 🧠 DeskMind — AI Helpdesk Agent on the MERN Stack

[![CI](https://github.com/manmadhan00/DeskMind/actions/workflows/ci.yml/badge.svg)](https://github.com/manmadhan00/DeskMind/actions/workflows/ci.yml)
![Stack](https://img.shields.io/badge/stack-MongoDB%20·%20Express%20·%20React%20·%20Node-4f46e5)
![License](https://img.shields.io/badge/license-MIT-0d9488)

DeskMind is a full-stack helpdesk where an **AI triage agent** works every ticket the moment it arrives. It classifies the issue, sets priority and SLA, finds the right help article and drafts a reply. Tickets it is unsure about, and every P1, go to a human. When a human corrects it, the agent retrains on the spot.

Every decision is **explainable**. Support agents see the class probabilities, the words that drove the decision, the priority rules that fired and a step-by-step reasoning trace.

![Agent console](docs/agent-console.webp)

## Why it matters

Support teams lose hours sorting tickets by hand. Urgent issues wait in the same queue as feature ideas. DeskMind does the sorting and the first draft, so people only make the decisions that need judgement.

## Agent pipeline

```
ticket ─► classify ─► prioritise ─► retrieve ─► draft ─► decide
          Naive Bayes   rule engine    TF-IDF      template   confidence < 0.6 or P1
          + evidence    + SLA hours    over KB     (+ LLM)    → human, else one-click send
                 ▲
                 └──── human corrections retrain the classifier (online learning)
```

| Step | How it works |
|---|---|
| **Classify** | Multinomial Naive Bayes over unigrams and bigrams, with light stemming. Returns probabilities and the evidence words. |
| **Prioritise** | Weighted rules: service impact, urgency, money at risk, blocked user, sentiment, delay and customer tier. Gives P1–P4 and an SLA due time. |
| **Retrieve** | TF-IDF cosine search over the knowledge base, with a small boost for the predicted category. |
| **Draft** | A reply built from the category, the best article and the SLA promise. A local LLM via Ollama can optionally polish it. |
| **Decide** | Low confidence or P1 goes to a human. Otherwise the draft is ready to send in one click. |
| **Learn** | Changing the category in the console calls `learnCorrection()`, so the model improves while in use. |

## Measured results

Measured on a **held-out set of 20 tickets** written separately from the training phrases (`npm run eval`):

| Metric | Result |
|---|---|
| Category accuracy | **19 / 20 (95%)** |
| Priority accuracy | **18 / 20 (90%)** |
| Accuracy on tickets the agent auto-handled | **11 / 11 (100%)** |
| Sent to a human for review | 9 / 20 |
| Triage time per ticket | ~3 ms (no GPU, no API key) |

This is a small test set, so treat the numbers as a sanity check rather than a benchmark. The confidence threshold trades coverage for safety: when the agent is unsure, it asks a human.

## Features

- **Customer portal**: raise tickets, follow the conversation and reply.
- **Agent console**: a live queue (Socket.IO), filters by status, category, priority and auto/human, and SLA countdowns with breach highlighting.
- **AI panel**: class probabilities, evidence words, priority reasons, KB matches, reasoning trace, an editable draft, Send, Re-run agent and Resolve.
- **Human-in-the-loop**: category and priority overrides are logged on the ticket and retrain the model.
- **KPIs**: open tickets, P1s, SLA breaches, auto-handled %, AI agreement % and corrections learned.
- **Security**: JWT auth, bcrypt-hashed passwords, role-based access (customer/agent/admin), helmet, rate limiting on auth. Customers never see AI internals.

## Tech stack

**MongoDB** (Mongoose) · **Express** · **React 18** (Vite) · **Node.js** · Socket.IO · JWT · node:test + Supertest · Docker · GitHub Actions

## Run it

**Windows:** double-click `run.bat`. It installs, builds and opens http://localhost:4000.

**Any OS:**

```bash
npm run setup      # install server + client
npm run build      # build the React app
npm start          # http://localhost:4000
```

No MongoDB? Leave `MONGO_URI` empty and DeskMind starts an in-memory MongoDB with demo data.

**Docker:** `docker compose up --build` (app + MongoDB 7).

Demo logins (password `demo1234`): `agent@deskmind.dev` · `customer@deskmind.dev` · `admin@deskmind.dev`

```bash
npm test           # 9 tests: agent logic + API, auth, roles
npm run eval       # held-out accuracy report
```

## Project structure

```
server/src/agent/triage.js     classifier, priority rules, retrieval, drafting, agent
server/src/agent/evaluate.js   held-out evaluation
server/src/routes/             auth + tickets REST API
server/src/models/             User, Ticket, Counter (Mongoose)
client/src/components/         Login, CustomerPortal, AgentConsole
```

## Roadmap

- Replace Naive Bayes with sentence embeddings once there is enough labelled data
- Email ingestion (IMAP) and WhatsApp channel
- Duplicate-ticket detection and auto-merge

---
Built by **Madhan V** · MIT License
