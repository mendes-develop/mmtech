import { describe, expect, test } from "@jest/globals";
import { Hono } from "hono";
import { NO_BUSINESS_MESSAGE, noBusinessResponse } from "./no-business";

describe("noBusinessResponse", () => {
	test("403 with a clear message, not a generic Unauthorized", async () => {
		const app = new Hono();
		app.get("/payments", (c) => noBusinessResponse(c));

		const res = await app.request("/payments");

		expect(res.status).toBe(403);
		expect(await res.json()).toEqual({
			error: { message: NO_BUSINESS_MESSAGE },
		});
	});

	test("the message says what to do next", () => {
		expect(NO_BUSINESS_MESSAGE).toMatch(/no business/i);
		expect(NO_BUSINESS_MESSAGE).toMatch(/create a business/i);
	});
});
