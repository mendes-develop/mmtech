import { describe, expect, test } from "@jest/globals";
import { Hono } from "hono";
import { clientIp, createFixedWindowLimiter, rateLimit } from "./rate-limit";

describe("createFixedWindowLimiter", () => {
	test("allows up to the limit per key, then blocks", () => {
		const limiter = createFixedWindowLimiter({
			limit: 2,
			windowMs: 60_000,
			now: () => 0,
		});
		expect(limiter("a").allowed).toBe(true);
		expect(limiter("a").allowed).toBe(true);
		expect(limiter("a").allowed).toBe(false);
	});

	test("keys are counted separately", () => {
		const limiter = createFixedWindowLimiter({
			limit: 1,
			windowMs: 60_000,
			now: () => 0,
		});
		expect(limiter("a").allowed).toBe(true);
		expect(limiter("b").allowed).toBe(true);
		expect(limiter("a").allowed).toBe(false);
	});

	test("resets after the window passes", () => {
		let time = 0;
		const limiter = createFixedWindowLimiter({
			limit: 1,
			windowMs: 1_000,
			now: () => time,
		});
		expect(limiter("a").allowed).toBe(true);
		expect(limiter("a").allowed).toBe(false);
		time = 1_000;
		expect(limiter("a").allowed).toBe(true);
	});

	test("reports seconds until the window resets, at least 1", () => {
		let time = 2_500;
		const limiter = createFixedWindowLimiter({
			limit: 1,
			windowMs: 10_000,
			now: () => time,
		});
		limiter("a");
		time = 4_500;
		expect(limiter("a").retryAfterSeconds).toBe(8);
		time = 12_499;
		expect(limiter("a").retryAfterSeconds).toBe(1);
	});
});

describe("clientIp", () => {
	const app = new Hono();
	app.get("/", (c) => c.text(clientIp(c)));

	test("uses the rightmost X-Forwarded-For entry, the one the proxy added", async () => {
		const res = await app.request("/", {
			headers: { "x-forwarded-for": "9.9.9.9, 203.0.113.7" },
		});
		expect(await res.text()).toBe("203.0.113.7");
	});

	test("falls back to X-Real-IP, then unknown", async () => {
		const real = await app.request("/", {
			headers: { "x-real-ip": "198.51.100.4" },
		});
		expect(await real.text()).toBe("198.51.100.4");
		const none = await app.request("/");
		expect(await none.text()).toBe("unknown");
	});
});

describe("rateLimit middleware", () => {
	test("returns 429 with Retry-After once the limit is hit", async () => {
		const app = new Hono();
		app.post(
			"/limited",
			rateLimit(
				createFixedWindowLimiter({
					limit: 2,
					windowMs: 60_000,
					now: () => 0,
				}),
			),
			(c) => c.json({ ok: true }),
		);
		const headers = { "x-forwarded-for": "203.0.113.50" };
		expect(
			(await app.request("/limited", { method: "POST", headers })).status,
		).toBe(200);
		expect(
			(await app.request("/limited", { method: "POST", headers })).status,
		).toBe(200);

		const blocked = await app.request("/limited", { method: "POST", headers });
		expect(blocked.status).toBe(429);
		expect(blocked.headers.get("Retry-After")).toBe("60");
		expect(await blocked.json()).toEqual({
			error: { message: "Too many requests, try again later" },
		});
	});

	test("a different client IP is not blocked by another client's usage", async () => {
		const app = new Hono();
		app.post(
			"/limited",
			rateLimit(
				createFixedWindowLimiter({
					limit: 1,
					windowMs: 60_000,
					now: () => 0,
				}),
			),
			(c) => c.json({ ok: true }),
		);
		await app.request("/limited", {
			method: "POST",
			headers: { "x-forwarded-for": "198.51.100.1" },
		});
		const other = await app.request("/limited", {
			method: "POST",
			headers: { "x-forwarded-for": "198.51.100.2" },
		});
		expect(other.status).toBe(200);
	});
});
