import Stripe from "stripe";
import {
	type CreatePaymentIntentInput,
	createPaymentIntentInput,
} from "./schemas";
import { CURRENCY, type Country, type StripeFactory } from "./types";

export type PaymentsConfig = {
	/** Platform secret keys, one per country. Read from env by the caller. */
	secretKeys: Record<Country, string>;
	/** Webhook signing secrets, one per country. */
	webhookSecrets: Record<Country, string>;
};

/** Read config from env. Throws if any key is missing. */
export function paymentsConfigFromEnv(
	env: Record<string, string | undefined> = process.env,
): PaymentsConfig {
	const usKey = requireEnv(env, "STRIPE_SECRET_KEY_US");
	const brKey = requireEnv(env, "STRIPE_SECRET_KEY_BR");
	const usHook = requireEnv(env, "STRIPE_WEBHOOK_SECRET_US");
	const brHook = requireEnv(env, "STRIPE_WEBHOOK_SECRET_BR");
	return {
		secretKeys: { US: usKey, BR: brKey },
		webhookSecrets: { US: usHook, BR: brHook },
	};
}

function requireEnv(
	env: Record<string, string | undefined>,
	name: string,
): string {
	const value = env[name];
	if (!value) throw new Error(`Missing payments env var: ${name}`);
	return value;
}

const defaultStripeFactory = (config: PaymentsConfig): StripeFactory => {
	const opts = { typescript: true as const };
	const clients: Record<Country, Stripe> = {
		US: new Stripe(config.secretKeys.US, opts),
		BR: new Stripe(config.secretKeys.BR, opts),
	};
	return (country) => clients[country];
};

export type PaymentIntentMetadata = {
	business_id: string;
	checkout_id: string;
	payment_id: string;
};

export function createPayments(
	config: PaymentsConfig,
	stripeFactory?: StripeFactory,
) {
	const stripeFor = stripeFactory ?? defaultStripeFactory(config);

	return {
		/**
		 * Create a PaymentIntent that sends funds to a connected account,
		 * minus the platform fee. Amounts are integer cents.
		 */
		async createPaymentIntent(raw: CreatePaymentIntentInput) {
			const input = createPaymentIntentInput.parse(raw);
			const metadata: PaymentIntentMetadata = {
				business_id: input.businessId,
				checkout_id: input.checkoutId,
				payment_id: input.paymentId,
			};

			return stripeFor(input.country).paymentIntents.create({
				amount: input.amountCents,
				currency: CURRENCY[input.country],
				description: input.description,
				automatic_payment_methods: { enabled: true },
				application_fee_amount: input.serviceFeeCents,
				transfer_data: { destination: input.stripeAccountId },
				on_behalf_of: input.stripeAccountId,
				transfer_group: input.checkoutId,
				metadata,
			});
		},

		/**
		 * Verify the webhook signature against the raw request body and parse the event.
		 * Async on purpose: it works on Node, Bun, and edge runtimes.
		 */
		async constructWebhookEvent(
			rawBody: string,
			signature: string,
			country: Country,
		): Promise<Stripe.Event> {
			return stripeFor(country).webhooks.constructEventAsync(
				rawBody,
				signature,
				config.webhookSecrets[country],
			);
		},
	};
}

export type Payments = ReturnType<typeof createPayments>;
