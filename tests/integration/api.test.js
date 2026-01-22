const request = require("supertest");
const app = require("../../src/index");

describe("Rate Limit API - Integration Tests", () => {
  test("should return 400 for invalid input (missing fields)", async () => {
    const res = await request(app).post("/rate-limit/check").send({});
    expect(res.statusCode).toBe(400);
    expect(res.body).toHaveProperty("error");
  });

  test("should return 400 for invalid input (wrong types)", async () => {
    const res = await request(app)
      .post("/rate-limit/check")
      .send({ clientId: 123, resourcePath: true });

    expect(res.statusCode).toBe(400);
    expect(res.body).toHaveProperty("error");
  });

  test("should allow requests within limit and return required 200 response schema", async () => {
    const body = { clientId: "integrationClient", resourcePath: "/payments/create" };

    const res = await request(app).post("/rate-limit/check").send(body);

    expect(res.statusCode).toBe(200);

    // Required fields from spec
    expect(res.body).toHaveProperty("currentRequests");
    expect(res.body).toHaveProperty("limit");
    expect(res.body).toHaveProperty("remaining");
    expect(res.body).toHaveProperty("resetTime");

    expect(typeof res.body.currentRequests).toBe("number");
    expect(typeof res.body.limit).toBe("number");
    expect(typeof res.body.remaining).toBe("number");
    expect(typeof res.body.resetTime).toBe("string");

    // resetTime should be valid ISO date
    expect(new Date(res.body.resetTime).toString()).not.toBe("Invalid Date");
  });

  test("should block when limit exceeded and include correct X-RateLimit-* headers", async () => {
    const body = { clientId: "integrationBlockClient", resourcePath: "/payments/create" };

    // default limit is 5 per window
    for (let i = 0; i < 5; i++) {
      const res = await request(app).post("/rate-limit/check").send(body);
      expect(res.statusCode).toBe(200);
    }

    const blocked = await request(app).post("/rate-limit/check").send(body);

    expect(blocked.statusCode).toBe(429);

    // Required headers
    expect(blocked.headers["x-ratelimit-limit"]).toBeDefined();
    expect(blocked.headers["x-ratelimit-remaining"]).toBe("0");
    expect(blocked.headers["x-ratelimit-reset"]).toBeDefined();

    // reset header must be unix timestamp (seconds)
    const reset = Number(blocked.headers["x-ratelimit-reset"]);
    expect(Number.isNaN(reset)).toBe(false);
    expect(reset).toBeGreaterThan(0);
  });
});
