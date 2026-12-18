const { Schema, model } = require("mongoose");
const User = model("User", new Schema({
  name: String, email: { type: String, unique: true, lowercase: true, trim: true },
  passwordHash: String, role: { type: String, enum: ["customer", "agent", "admin"], default: "customer" },
  tier: { type: String, enum: ["standard", "enterprise"], default: "standard" },
}, { timestamps: true }));
const Counter = model("Counter", new Schema({ _id: String, seq: Number }));
const Message = new Schema({ from: { type: String, enum: ["customer", "agent", "system"] }, author: String, text: String }, { timestamps: true });
const Ticket = model("Ticket", new Schema({
  number: { type: Number, unique: true }, subject: String, body: String,
  customer: { type: Schema.Types.ObjectId, ref: "User" }, customerName: String,
  status: { type: String, enum: ["open", "pending", "resolved"], default: "open" },
  category: String, priority: String, dueAt: Date, assignee: String,
  ai: { category: String, confidence: Number, probs: Object, evidence: [String], priority: String, score: Number, reasons: [String], kb: Array, draft: String, routed: String, trace: Array, ms: Number },
  overridden: { type: Boolean, default: false }, messages: [Message],
}, { timestamps: true }));
async function nextNumber() { const c = await Counter.findByIdAndUpdate("ticket", { $inc: { seq: 1 } }, { upsert: true, returnDocument: "after" }); return 1000 + c.seq; }
module.exports = { User, Ticket, nextNumber };
