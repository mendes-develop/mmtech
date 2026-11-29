import { createProductInput, startSubscriptionInput } from "@repo/zod-types";
import { Hono } from "hono";
import { env } from "hono/adapter";
import type { AppOpenAPI } from "../../base/type";
import { stripeClientFor, stripeKeysFromEnv } from "../../stripe";
import { authMiddleware } from "../middleware/authentication";
import { dbContext } from "../middleware/dbContext";
import { createFixedWindowLimiter, rateLimit } from "../middleware/rate-limit";
import {
	PaymentError,
	type PaymentsDeps,
	cancelSubscriptionForBusiness,
	checkoutProduct,
	createProductForBusiness,
	listProductsForBusiness,
	listSubscriptionsForBusiness,
	startSubscription,
} from "./payments.service";

export const paymentsHttp = new Hono<AppOpenAPI>();

// Public endpoints, limited per client IP and per instance (see rate-limit.ts).
const PUBLIC_WINDOW_MS = 60_000;
const PUBLIC_LIMIT_PER_WINDOW = 20;
const checkoutLimit = rateLimit(
	createFixedWindowLimiter({
		limit: PUBLIC_LIMIT_PER_WINDOW,
		windowMs: PUBLIC_WINDOW_MS,
	}),
);
const subscribeLimit = rateLimit(
	createFixedWindowLimiter({
		limit: PUBLIC_LIMIT_PER_WINDOW,
		windowMs: PUBLIC_WINDOW_MS,
	}),
);

function depsFrom(c: {
	req: { raw: unknown };
	get: (k: "dto") => AppOpenAPI["Variables"]["dto"];
}): PaymentsDeps {
	const keys = stripeKeysFromEnv(env(c as never));
	return {
		dto: c.get("dto").Payments,
		stripeFor: stripeClientFor(keys),
		keys,
	};
}

function errorResponse(
	c: {
		json: (
			body: unknown,
			status: 400 | 401 | 404 | 409 | 500 | 503,
		) => Response;
	},
	error: unknown,
) {
	if (error instanceof PaymentError)
		return c.json({ error: { message: error.message } }, error.status);
	if (error instanceof Error && error.name === "ZodError") {
		return c.json({ error: { message: "Invalid input" } }, 400);
	}
	throw error;
}

// Business (logged in)
paymentsHttp.post(
	"/payments/products",
	authMiddleware,
	dbContext,
	async (c) => {
		const businessId = c.get("businessId");
		if (!businessId) return c.json({ error: "Unauthorized" }, 401);
		const body = await c.req.json().catch(() => null);
		const parsed = createProductInput.safeParse(body);
		if (!parsed.success)
			return c.json(
				{
					error: {
						message: parsed.error.issues[0]?.message ?? "Invalid input",
					},
				},
				400,
			);
		try {
			const product = await createProductForBusiness(
				depsFrom(c),
				businessId,
				parsed.data,
			);
			return c.json({ data: product }, 200);
		} catch (error) {
			return errorResponse(c, error);
		}
	},
);

paymentsHttp.get("/payments/products", authMiddleware, dbContext, async (c) => {
	const businessId = c.get("businessId");
	if (!businessId) return c.json({ error: "Unauthorized" }, 401);
	return c.json(
		{ data: await listProductsForBusiness(depsFrom(c), businessId) },
		200,
	);
});

paymentsHttp.get(
	"/payments/subscriptions",
	authMiddleware,
	dbContext,
	async (c) => {
		const businessId = c.get("businessId");
		if (!businessId) return c.json({ error: "Unauthorized" }, 401);
		return c.json(
			{ data: await listSubscriptionsForBusiness(depsFrom(c), businessId) },
			200,
		);
	},
);

paymentsHttp.post(
	"/payments/subscriptions/:id/cancel",
	authMiddleware,
	dbContext,
	async (c) => {
		const businessId = c.get("businessId");
		if (!businessId) return c.json({ error: "Unauthorized" }, 401);
		try {
			const data = await cancelSubscriptionForBusiness(
				depsFrom(c),
				businessId,
				c.req.param("id"),
			);
			return c.json({ data }, 200);
		} catch (error) {
			return errorResponse(c, error);
		}
	},
);

// Customer (public, no login)
paymentsHttp.post(
	"/payments/checkout/:productId",
	checkoutLimit,
	dbContext,
	async (c) => {
		try {
			const data = await checkoutProduct(depsFrom(c), c.req.param("productId"));
			return c.json({ data }, 200);
		} catch (error) {
			return errorResponse(c, error);
		}
	},
);

paymentsHttp.post(
	"/payments/subscriptions/:productId",
	subscribeLimit,
	dbContext,
	async (c) => {
		const body = await c.req.json().catch(() => null);
		const parsed = startSubscriptionInput.safeParse(body);
		if (!parsed.success)
			return c.json({ error: { message: "A valid email is required" } }, 400);
		try {
			const data = await startSubscription(
				depsFrom(c),
				c.req.param("productId"),
				parsed.data.email,
			);
			return c.json({ data }, 200);
		} catch (error) {
			return errorResponse(c, error);
		}
	},
);
