function errorHandler(err, req, res, next) {
  console.error("[Error]", {
    message: err.message,
    stack: err.stack,
    path: req.path,
  });

  // Redis down or unavailable => 503 is best
  if (err.message && err.message.toLowerCase().includes("redis")) {
    return res.status(503).json({ error: "Rate limiting unavailable" });
  }

  return res.status(500).json({ error: "Internal Server Error" });
}

module.exports = { errorHandler };
