const { createClient } = require("redis");

const REDIS_HOST = process.env.REDIS_HOST;
const REDIS_PORT = process.env.REDIS_PORT;
const REDIS_PASSWORD = process.env.REDIS_PASSWORD;

const redisUrl = `redis://${REDIS_HOST}:${REDIS_PORT}`;

const client = createClient({
  url: redisUrl,
  password: REDIS_PASSWORD || undefined,
});

client.on("error", (err) => {
  console.error("[Redis] Client Error:", err);
});

module.exports = { client };
