import Stripe from "stripe";

export type StripeCountry = "US" | "BR";

export const STRIPE_CURRENCY: Record<StripeCountry, "usd" | "brl"> = {
	US: "usd",
	BR: "brl",
};

/** A key is undefined when its env var is missing or empty, so one country can be unconfigured. */
export type StripeKeys = {
	secretKey: Partial<Record<StripeCountry, string>>;
	webhookSecret: Partial<Record<StripeCountry, string>>;
};

/** Read Stripe keys from env bindings. Never throws: a missing key stays undefined. */
export function stripeKeysFromEnv(
	env: Record<string, string | undefined>,
): StripeKeys {
	const get = (name: string) => env[name] || undefined;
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

/** Builds the client lazily, so a country with no key only fails when it is used. */
export function stripeClientFor(keys: StripeKeys): StripeFor {
	return (country) => {
		const secretKey = keys.secretKey[country];
		if (!secretKey) throw new Error(`Missing Stripe secret key for ${country}`);
		return createStripeClient(secretKey);
	};
}

/** Verify a webhook signature against the raw body and parse the event. Async works on Node, Bun, and edge. */
export function verifyStripeWebhook(
	stripe: Stripe,
	rawBody: string,
	signature: string,
	webhookSecret: string,
): Promise<Stripe.Event> {
	return stripe.webhooks.constructEventAsync(rawBody, signature, webhookSecret);
}
