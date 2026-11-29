import Stripe from "stripe";

export type StripeCountry = "US" | "BR";

export const STRIPE_CURRENCY: Record<StripeCountry, "usd" | "brl"> = {
	US: "usd",
	BR: "brl",
};

export type StripeKeys = {
	secretKey: Record<StripeCountry, string>;
	webhookSecret: Record<StripeCountry, string>;
};

/** Read Stripe keys from env bindings. Throws if a key for a used country is missing. */
export function stripeKeysFromEnv(
	env: Record<string, string | undefined>,
): StripeKeys {
	const get = (name: string) => {
		const value = env[name];
		if (!value) throw new Error(`Missing Stripe env var: ${name}`);
		return value;
	};
	return {
		secretKey: {
			US: get("STRIPE_SECRET_KEY_US"),
			BR: get("STRIPE_SECRET_KEY_BR"),
		},
		webhookSecret: {
			US: get("STRIPE_WEBHOOK_SECRET_US"),
			BR: get("STRIPE_WEBHOOK_SECRET_BR"),
		},
	};
}

export function createStripeClient(secretKey: string): Stripe {
	return new Stripe(secretKey, { typescript: true });
}

export type StripeFor = (country: StripeCountry) => Stripe;

/** Verify a webhook signature against the raw body and parse the event. Async works on Node, Bun, and edge. */
export function verifyStripeWebhook(
	stripe: Stripe,
	rawBody: string,
	signature: string,
	webhookSecret: string,
): Promise<Stripe.Event> {
	return stripe.webhooks.constructEventAsync(rawBody, signature, webhookSecret);
}
