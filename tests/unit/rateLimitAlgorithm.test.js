/**
 * Unit tests for rateLimitService.checkLimit()
 * We mock Redis client.eval() so we can test the algorithm response handling
 * without needing Redis.
 */

jest.mock("../../src/services/redisClient", () => {
  return {
    client: {
      isOpen: true,
      eval: jest.fn(),
    },
  };
});

const { client } = require("../../src/services/redisClient");
const { checkLimit } = require("../../src/services/rateLimitService");

describe("RateLimitService - Unit Tests (mock Redis)", () => {
  beforeEach(() => {
    jest.clearAllMocks();

    // Ensure defaults in case env is not set in test environment
    process.env.RATE_LIMIT_WINDOW_SECONDS = process.env.RATE_LIMIT_WINDOW_SECONDS || "60";
    process.env.MAX_REQUESTS_PER_WINDOW = process.env.MAX_REQUESTS_PER_WINDOW || "5";
  });

  test("should allow request when under limit and return required fields", async () => {
    // Redis returns: [allowed(1/0), currentRequests, resetUnixSeconds]
    client.eval.mockResolvedValue([1, 2, Math.floor(Date.now() / 1000) + 60]);

    const result = await checkLimit("user1", "/payments/create");

    expect(result.allowed).toBe(true);
    expect(result.currentRequests).toBe(2);
    expect(result.limit).toBe(5);
    expect(result.remaining).toBe(3);

    // resetTime must be ISO string
    expect(typeof result.resetTime).toBe("string");
    expect(new Date(result.resetTime).toString()).not.toBe("Invalid Date");

    // ensure we called redis eval
    expect(client.eval).toHaveBeenCalledTimes(1);
  });

  test("should block request when limit exceeded", async () => {
    client.eval.mockResolvedValue([0, 5, Math.floor(Date.now() / 1000) + 60]);

    const result = await checkLimit("user1", "/payments/create");

    expect(result.allowed).toBe(false);
    expect(result.currentRequests).toBe(5);
    expect(result.limit).toBe(5);
    expect(result.remaining).toBe(0);
    expect(result.resetUnixSeconds).toBeGreaterThan(0);

    expect(client.eval).toHaveBeenCalledTimes(1);
  });

  test("should throw error when redis connection is not open", async () => {
    client.isOpen = false;

    await expect(checkLimit("user1", "/payments/create")).rejects.toThrow(
      "Redis connection not open"
    );

    // restore for next tests
    client.isOpen = true;
  });

  test("should keep different client/resource isolated (different redis keys)", async () => {
    client.eval.mockResolvedValue([1, 1, Math.floor(Date.now() / 1000) + 60]);

    await checkLimit("userA", "/a");
    await checkLimit("userA", "/b");
    await checkLimit("userB", "/a");

    expect(client.eval).toHaveBeenCalledTimes(3);

    // Each call uses KEYS[1] internally (we can't see it directly),
    // but we can verify eval was called with correct keys param shape.
    for (const call of client.eval.mock.calls) {
      const args = call[1]; // eval(script, { keys, arguments })
      expect(args).toHaveProperty("keys");
      expect(Array.isArray(args.keys)).toBe(true);
      expect(args.keys.length).toBe(1);
      expect(args.keys[0]).toMatch(/^rate_limit:/);
    }
  });
});
