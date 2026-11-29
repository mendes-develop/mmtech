import { afterAll, beforeAll, describe, expect, test } from "@jest/globals";
import { Hono } from "hono";
import { sign } from "hono/jwt";
import type { AppOpenAPI } from "../../base/type";
import { generateToken } from "../../jwt_token";
import { authMiddleware } from "./authentication";

// This file does not mock jwt_token: every token here is a real HS256 token.
const SECRET = "amb-35-test-secret";
const OTHER_SECRET = "amb-35-some-other-secret";

const app = new Hono<AppOpenAPI>();
app.get("/protected", authMiddleware, (c) =>
	c.json({
		authId: c.get("authId"),
		clientId: c.get("clientId"),
		businessId: c.get("businessId"),
	}),
);

const request = (authorization?: string) =>
	app.request("/protected", {
		headers: authorization === undefined ? {} : { authorization },
	});

const unauthorized = { error: "Unauthorized" };

let previousSecret: string | undefined;
beforeAll(() => {
	previousSecret = process.env.JWT_SECRET_KEY;
	process.env.JWT_SECRET_KEY = SECRET;
});
afterAll(() => {
	if (previousSecret === undefined)
		Reflect.deleteProperty(process.env, "JWT_SECRET_KEY");
	else process.env.JWT_SECRET_KEY = previousSecret;
});

describe("authMiddleware with a real JWT", () => {
	test("accepts a token from generateToken and sets the ids from it", async () => {
		const token = await generateToken(
			{ authId: "AU_1", clientId: "CL_1", businessId: "BS_1" },
			SECRET,
		);

		const res = await request(`Bearer ${token}`);

		expect(res.status).toBe(200);
		expect(await res.json()).toEqual({
			authId: "AU_1",
			clientId: "CL_1",
			businessId: "BS_1",
		});
	});

	test("accepts a token without businessId and leaves it undefined", async () => {
		const token = await generateToken(
			{ authId: "AU_2", clientId: "CL_2" },
			SECRET,
		);

		const res = await request(`Bearer ${token}`);

		expect(res.status).toBe(200);
		const body = (await res.json()) as Record<string, unknown>;
		expect(body.authId).toBe("AU_2");
		expect(body.clientId).toBe("CL_2");
		expect(body.businessId).toBeUndefined();
	});

	test("401 when there is no Authorization header", async () => {
		const res = await request();

		expect(res.status).toBe(401);
		expect(await res.json()).toEqual(unauthorized);
	});

	test("401 when the bearer token is empty", async () => {
		const res = await request("Bearer ");

		expect(res.status).toBe(401);
		expect(await res.json()).toEqual(unauthorized);
	});

	test("401 for a value that is not a JWT", async () => {
		const res = await request("Bearer not-a-jwt");

		expect(res.status).toBe(401);
		expect(await res.json()).toEqual(unauthorized);
	});

	test("401 for a token signed with a different secret", async () => {
		const token = await generateToken(
			{ authId: "AU_3", clientId: "CL_3" },
			OTHER_SECRET,
		);

		const res = await request(`Bearer ${token}`);

		expect(res.status).toBe(401);
		expect(await res.json()).toEqual(unauthorized);
	});

	test("401 when the payload is changed after signing", async () => {
		const token = await generateToken(
			{ authId: "AU_4", clientId: "CL_4" },
			SECRET,
		);
		const [header, , signature] = token.split(".");
		const forgedPayload = Buffer.from(
			JSON.stringify({ authId: "AU_ADMIN", clientId: "CL_ADMIN" }),
		).toString("base64url");

		const res = await request(`Bearer ${header}.${forgedPayload}.${signature}`);

		expect(res.status).toBe(401);
		expect(await res.json()).toEqual(unauthorized);
	});

	test("401 for an expired token", async () => {
		const expired = await sign(
			{
				authId: "AU_5",
				clientId: "CL_5",
				exp: Math.floor(Date.now() / 1000) - 60,
			},
			SECRET,
		);

		const res = await request(`Bearer ${expired}`);

		expect(res.status).toBe(401);
		expect(await res.json()).toEqual(unauthorized);
	});
});
