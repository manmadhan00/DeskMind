require("dotenv").config({ quiet: true });
const http = require("http"); const { Server } = require("socket.io");
const { connect } = require("./db"); const { createApp } = require("./app"); const { seed } = require("./seed");
(async () => {
  await connect();
  const server = http.createServer(); const io = new Server(server, { cors: { origin: "*" } });
  const app = createApp(io); server.on("request", app);
  await seed(app.locals.agent);
  const port = process.env.PORT || 4000;
  server.listen(port, () => console.log(`DeskMind running on http://localhost:${port}`));
})();
