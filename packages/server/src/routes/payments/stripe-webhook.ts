import { Hono } from "hono";
import { env } from "hono/adapter";
import type { AppOpenAPI } from "../../base/type";
import { stripeClientFor, stripeKeysFromEnv } from "../../stripe";
import { dbContext } from "../middleware/dbContext";
import { PaymentError, handleStripeWebhook } from "./payments.service";

export const stripeWebhookRouter = new Hono<AppOpenAPI>();

// Stripe posts here. No JWT: the signature check is the authentication.
stripeWebhookRouter.post("/payments/webhook/:country", dbContext, async (c) => {
	const country = c.req.param("country");
	if (country !== "US" && country !== "BR")
		return c.json({ error: "Unknown country" }, 404);

	const signature = c.req.header("stripe-signature");
	if (!signature) return c.json({ error: "Missing stripe-signature" }, 400);

	const keys = stripeKeysFromEnv(env(c));
	const rawBody = await c.req.text();

	try {
		const result = await handleStripeWebhook(
			{
				dto: c.get("dto").Payments,
				stripeFor: stripeClientFor(keys),
				keys,
			},
			{ country, rawBody, signature },
		);
		return c.json({ received: true, result }, 200);
	} catch (error) {
		if (error instanceof PaymentError) {
			return c.json({ error: { message: error.message } }, error.status);
		}
		console.error(
			"stripe webhook rejected",
			error instanceof Error ? error.message : error,
		);
		return c.json({ error: "Invalid webhook" }, 400);
	}
});
