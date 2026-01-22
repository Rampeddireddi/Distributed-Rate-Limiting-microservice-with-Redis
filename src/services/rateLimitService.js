const { client } = require("./redisClient");

const WINDOW_SECONDS = parseInt(process.env.RATE_LIMIT_WINDOW_SECONDS || "60", 10);
const MAX_REQUESTS = parseInt(process.env.MAX_REQUESTS_PER_WINDOW || "5", 10);

// Lua script for atomic Sliding Window Log
// Returns: [allowed(1/0), currentRequests, resetUnixSeconds]
const SLIDING_WINDOW_LOG_LUA = `
local key = KEYS[1]
local nowMs = tonumber(ARGV[1])
local windowMs = tonumber(ARGV[2])
local limit = tonumber(ARGV[3])

-- remove old entries
redis.call('ZREMRANGEBYSCORE', key, 0, nowMs - windowMs)

local count = redis.call('ZCARD', key)

-- compute reset time based on oldest request in window
local oldest = redis.call('ZRANGE', key, 0, 0, 'WITHSCORES')
local resetUnix = math.floor((nowMs + windowMs) / 1000)
if oldest[2] ~= nil then
  resetUnix = math.floor((tonumber(oldest[2]) + windowMs) / 1000)
end

if count < limit then
  redis.call('ZADD', key, nowMs, tostring(nowMs))
  -- prevent memory growth: set TTL slightly > window
  redis.call('EXPIRE', key, math.ceil(windowMs / 1000) + 1)
  return {1, count + 1, resetUnix}
else
  return {0, count, resetUnix}
end
`;

async function checkLimit(clientId, resourcePath) {
  const key = `rate_limit:${clientId}:${resourcePath}`;
  const nowMs = Date.now();
  const windowMs = WINDOW_SECONDS * 1000;

  // ensure redis connected
  if (!client.isOpen) {
    throw new Error("Redis connection not open");
  }

  const result = await client.eval(SLIDING_WINDOW_LOG_LUA, {
    keys: [key],
    arguments: [String(nowMs), String(windowMs), String(MAX_REQUESTS)],
  });

  const allowed = result[0] === 1;
  const currentRequests = Number(result[1]);
  const resetUnixSeconds = Number(result[2]);

  const remaining = Math.max(0, MAX_REQUESTS - currentRequests);
  const resetTimeIso = new Date(resetUnixSeconds * 1000).toISOString();

  return {
    allowed,
    currentRequests,
    limit: MAX_REQUESTS,
    remaining,
    resetUnixSeconds,
    resetTime: resetTimeIso,
  };
}

module.exports = { checkLimit };
