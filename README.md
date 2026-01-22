# Distributed Rate Limiter Microservice (Redis + Sliding Window Log)

A standalone **distributed rate-limiting microservice** built with **Node.js + Express** and **Redis**.  
It enforces per-`clientId` + per-`resourcePath` request limits using the **Sliding Window Log** algorithm with **atomic Redis Lua scripting**.

---

## Features

- `POST /rate-limit/check` to validate if a request is allowed
- Distributed rate limiting using Redis (shared state across instances)
- Sliding Window Log algorithm (accurate time-based limiting)
- Atomic operations via Redis Lua script (prevents race conditions)
- Configurable window + max requests via environment variables
- `GET /health` endpoint to check service + Redis connectivity
- Dockerized with `docker-compose` orchestration and health checks
- Unit tests + Integration tests (Jest + Supertest)

---

## Requirements

- Docker + Docker Compose
- (Optional for local run) Node.js 18+

---

##  Environment Variables

- Create a `.env` file in the project root (same folder as `docker-compose.yml`):

## env
- REDIS_PASSWORD=mysecretpassword
- RATE_LIMIT_WINDOW_SECONDS=60
- MAX_REQUESTS_PER_WINDOW=5

## Reference template: .env.example

## Run using Docker Compose
1. Build & start services
- docker compose up --build


 - Services started:

- Redis (with password authentication)

- Rate Limiter API (Express server)

2. Check running containers
- docker compose ps
- Health Check
- Endpoint

 - GET /health

## Example
curl -i http://localhost:3000/health

Expected Response
{
  "status": "ok",
  "redis": "up"
}

 Rate Limit API
Endpoint

POST /rate-limit/check

Request Body
{
  "clientId": "string",
  "resourcePath": "string"
}

200 OK (Allowed)

Response body contains:

{
  "currentRequests": 2,
  "limit": 5,
  "remaining": 3,
  "resetTime": "2026-01-21T10:30:00.000Z"
}

429 Too Many Requests (Blocked)

No JSON body is required.
Response headers include:

X-RateLimit-Limit

X-RateLimit-Remaining

X-RateLimit-Reset (unix timestamp seconds)

400 Bad Request (Invalid Input)

Example response:

{
  "error": "Invalid input: clientId and resourcePath are required"
}

 Example curl commands
Allowed requests (first few)
curl -i -X POST http://localhost:3000/rate-limit/check \
  -H "Content-Type: application/json" \
  -d '{"clientId":"user1","resourcePath":"/payments/create"}'

Trigger rate limit (send >5 requests quickly)

Run the above command 6+ times within 60 seconds.
You should get 429 Too Many Requests and X-RateLimit-* headers.

 ## Running Tests

Run tests inside the container:

docker compose exec rate-limiter npm test


## Test coverage includes:

Unit tests for core rate limiting logic (mocked Redis)

Integration tests for:

200 allowed requests

429 blocked requests + correct headers

400 invalid input handling

Algorithm Used: Sliding Window Log

For each clientId + resourcePath, Redis stores request timestamps in a Sorted Set (ZSET).

For each request:

Remove timestamps older than now - window

Count current requests in the window

If count < limit → allow and insert current timestamp

If count >= limit → block

All steps run atomically using a Redis Lua script to prevent race conditions.

