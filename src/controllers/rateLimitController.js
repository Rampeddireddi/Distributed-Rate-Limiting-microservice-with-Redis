const { checkLimit } = require("../services/rateLimitService");

async function rateLimitCheckHandler(req, res, next) {
  try {
    const { clientId, resourcePath } = req.body || {};

    if (
      typeof clientId !== "string" ||
      clientId.trim() === "" ||
      typeof resourcePath !== "string" ||
      resourcePath.trim() === ""
    ) {
      return res.status(400).json({
        error: "Invalid input: clientId and resourcePath are required",
      });
    }

    const result = await checkLimit(clientId.trim(), resourcePath.trim());

    if (result.allowed) {
      return res.status(200).json({
        currentRequests: result.currentRequests,
        limit: result.limit,
        remaining: result.remaining,
        resetTime: result.resetTime,
      });
    }

    // 429 with headers
    return res
      .status(429)
      .set("X-RateLimit-Limit", String(result.limit))
      .set("X-RateLimit-Remaining", "0")
      .set("X-RateLimit-Reset", String(result.resetUnixSeconds))
      .end();
  } catch (err) {
    return next(err);
  }
}

module.exports = { rateLimitCheckHandler };
