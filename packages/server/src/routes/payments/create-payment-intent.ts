import { createRoute, z } from "@hono/zod-openapi";
import { createPaymentInput, paymentIntentResponse } from "@repo/zod-types";
import { env } from "hono/adapter";
import type { AppRouteHandler } from "../../base/type";
import {
	type StripeCountry,
	createStripeClient,
	stripeKeysFromEnv,
} from "../../stripe";
import { authMiddleware } from "../middleware/authentication";
import { dbContext } from "../middleware/dbContext";
import {
	PaymentError,
	createPaymentIntentForBusiness,
} from "./payments.service";

const errorBody = z.object({ error: z.object({ message: z.string() }) });

export const createPaymentIntentSpec = createRoute({
	method: "post",
	path: "/payments/intents",
	tags: ["payments"],
	middleware: [authMiddleware, dbContext],
	request: {
		body: { content: { "application/json": { schema: createPaymentInput } } },
	},
	responses: {
		200: {
			description: "PaymentIntent created",
			content: {
				"application/json": {
					schema: z.object({ data: paymentIntentResponse }),
				},
			},
		},
		400: {
			description: "Invalid input",
			content: { "application/json": { schema: errorBody } },
		},
		401: {
			description: "Unauthorized",
			content: {
				"application/json": { schema: z.object({ error: z.string() }) },
			},
		},
		404: {
			description: "Business not found",
			content: { "application/json": { schema: errorBody } },
		},
		409: {
			description: "No connected Stripe account",
			content: { "application/json": { schema: errorBody } },
		},
	},
});

export const createPaymentIntentHandler: AppRouteHandler<
	typeof createPaymentIntentSpec
> = async (c) => {
	const businessId = c.get("businessId");
	if (!businessId) return c.json({ error: "Unauthorized" }, 401);

	const keys = stripeKeysFromEnv(env(c));
	const stripeClients: Record<
		StripeCountry,
		ReturnType<typeof createStripeClient>
	> = {
		US: createStripeClient(keys.secretKey.US),
		BR: createStripeClient(keys.secretKey.BR),
	};

	try {
		const data = await createPaymentIntentForBusiness(
			{
				dto: c.get("dto").Payments,
				stripeFor: (country) => stripeClients[country],
				keys,
			},
			businessId,
			c.req.valid("json"),
		);
		return c.json({ data }, 200);
	} catch (error) {
		if (error instanceof PaymentError) {
			return c.json({ error: { message: error.message } }, error.status);
		}
		throw error;
	}
};
