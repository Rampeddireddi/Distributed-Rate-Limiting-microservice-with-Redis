require("dotenv").config();

const express = require("express");
const { client } = require("./services/redisClient");
const { rateLimitCheckHandler } = require("./controllers/rateLimitController");
const { errorHandler } = require("./utils/errorHandler");

const app = express();
const PORT = 3000;

app.use(express.json());

// Structured logging (basic)
app.use((req, res, next) => {
  console.log("[Request]", {
    method: req.method,
    path: req.path,
    time: new Date().toISOString(),
  });
  next();
});

// Required endpoint: POST /rate-limit/check
app.post("/rate-limit/check", rateLimitCheckHandler);

// Required endpoint: GET /health
app.get("/health", async (req, res) => {
  try {
    if (!client.isOpen) {
      return res.status(200).json({ status: "ok", redis: "disconnected" });
    }
    const pong = await client.ping();
    return res.status(200).json({ status: "ok", redis: pong === "PONG" ? "up" : "down" });
  } catch (e) {
    return res.status(200).json({ status: "ok", redis: "down" });
  }
});

app.use(errorHandler);

async function start() {
  await client.connect();
  console.log("[Redis] connected");

  app.listen(PORT, () => {
    console.log(`[Server] running on port ${PORT}`);
  });
}

start().catch((err) => {
  console.error("[Startup Error]", err);
  process.exit(1);
});

module.exports = app; // for testing
