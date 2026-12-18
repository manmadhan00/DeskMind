const bcrypt = require("bcryptjs"); const { User, Ticket, nextNumber } = require("./models");
const DEMO = [
  ["Ravi Kumar", "customer@deskmind.dev", "customer", "enterprise"], ["Priya (Support)", "agent@deskmind.dev", "agent"], ["Admin", "admin@deskmind.dev", "admin"],
];
const TICKETS = [
  ["Charged twice this month", "My card was debited twice for the same subscription. Please refund the duplicate charge."],
  ["Dashboard down for whole team", "URGENT: the dashboard is down for our whole team since morning, we cannot work!!"],
  ["Reset email not arriving", "I forgot my password and the reset email never arrives, even in spam."],
  ["Parcel arrived damaged", "The parcel arrived today and the box was broken, the item inside is cracked."],
  ["Dark mode please", "It would be great if you add dark mode, we work late nights."],
  ["Export to Excel not working", "The export to excel button does nothing after the latest update."],
  ["Order a week late", "My order is a week late and tracking shows no update for 5 days."],
];
async function seed(agent) {
  if (await User.countDocuments()) return;
  const hash = await bcrypt.hash("demo1234", 10);
  const users = await User.insertMany(DEMO.map(([name, email, role, tier]) => ({ name, email, role, tier: tier || "standard", passwordHash: hash })));
  for (const [i, [subject, body]] of TICKETS.entries()) {
    const ai = await agent.run({ subject, body, customerName: users[0].name, tier: "enterprise" });
    await Ticket.create({ number: await nextNumber(), subject, body, customer: users[0]._id, customerName: users[0].name, status: i === 4 ? "pending" : "open",
      category: ai.category, priority: ai.priority, dueAt: new Date(Date.now() + (i === 6 ? -2 : ai.slaHours) * 36e5), ai, messages: [{ from: "customer", author: users[0].name, text: body }] });
  }
  console.log("Seeded demo users (password demo1234): customer@ / agent@ / admin@deskmind.dev");
}
module.exports = { seed };
