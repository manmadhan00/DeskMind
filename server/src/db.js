const mongoose = require("mongoose");
let mem;
async function connect(uri = process.env.MONGO_URI) {
  if (!uri) { // zero-setup demo: in-memory MongoDB
    const { MongoMemoryServer } = require("mongodb-memory-server");
    mem = await MongoMemoryServer.create(); uri = mem.getUri();
    console.log("MONGO_URI not set → using in-memory MongoDB (data resets on restart)");
  }
  await mongoose.connect(uri);
  return uri;
}
async function disconnect() { await mongoose.disconnect(); if (mem) await mem.stop(); }
module.exports = { connect, disconnect };
