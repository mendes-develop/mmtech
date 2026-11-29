import { describe, expect, test } from "bun:test";
import Stripe from "stripe";
import {
	type PaymentsConfig,
	createPayments,
	paymentsConfigFromEnv,
} from "./client";
import type { Country, StripeFactory } from "./types";
import { handlePaymentEvent } from "./webhook";

const config: PaymentsConfig = {
	secretKeys: { US: "sk_test_us", BR: "sk_test_br" },
	webhookSecrets: { US: "whsec_us", BR: "whsec_br" },
};

const validInput = {
	country: "US" as Country,
	amountCents: 2000,
	serviceFeeCents: 100,
	stripeAccountId: "acct_123",
	businessId: "biz_1",
	checkoutId: "chk_1",
	paymentId: "pay_1",
	description: "Table 4",
};

// Fake Stripe that records the PaymentIntent params and never touches the network.
function fakeStripe() {
	const calls: unknown[] = [];
	const fake = {
		paymentIntents: {
			create: async (params: unknown) => {
				calls.push(params);
				return { id: "pi_test", client_secret: "pi_test_secret" };
			},
		},
	};
	const factory: StripeFactory = () => fake as unknown as Stripe;
	return { factory, calls };
}

describe("createPaymentIntent", () => {
	test("sends cents, currency, fee, and transfer to the connected account", async () => {
		const { factory, calls } = fakeStripe();
		const payments = createPayments(config, factory);
		await payments.createPaymentIntent(validInput);

		expect(calls[0]).toMatchObject({
			amount: 2000,
			currency: "usd",
			application_fee_amount: 100,
			transfer_data: { destination: "acct_123" },
			on_behalf_of: "acct_123",
			transfer_group: "chk_1",
			metadata: {
				business_id: "biz_1",
				checkout_id: "chk_1",
				payment_id: "pay_1",
			},
		});
	});

	test("uses BRL for Brazil", async () => {
		const { factory, calls } = fakeStripe();
		await createPayments(config, factory).createPaymentIntent({
			...validInput,
			country: "BR",
		});
		expect((calls[0] as { currency: string }).currency).toBe("brl");
	});

	test("rejects a fee larger than the amount", async () => {
		const { factory } = fakeStripe();
		await expect(
			createPayments(config, factory).createPaymentIntent({
				...validInput,
				serviceFeeCents: 9999,
			}),
		).rejects.toThrow();
	});

	test("rejects a non-integer amount", async () => {
		const { factory } = fakeStripe();
		await expect(
			createPayments(config, factory).createPaymentIntent({
				...validInput,
				amountCents: 19.5,
			}),
		).rejects.toThrow();
	});

	test("rejects an account id that is not acct_", async () => {
		const { factory } = fakeStripe();
		await expect(
			createPayments(config, factory).createPaymentIntent({
				...validInput,
				stripeAccountId: "cus_1",
			}),
		).rejects.toThrow();
	});
});

describe("webhook signature", () => {
	const stripe = new Stripe("sk_test_us");
	const payload = JSON.stringify({
		id: "evt_1",
		object: "event",
		type: "payment_intent.succeeded",
		data: {
			object: {
				id: "pi_1",
				amount_received: 2000,
				metadata: {
					business_id: "biz_1",
					checkout_id: "chk_1",
					payment_id: "pay_1",
				},
			},
		},
	});

	test("accepts a correctly signed event", async () => {
		const header = await stripe.webhooks.generateTestHeaderStringAsync({
			payload,
			secret: config.webhookSecrets.US,
		});
		const event = await createPayments(
			config,
			() => stripe,
		).constructWebhookEvent(payload, header, "US");
		expect(event.id).toBe("evt_1");
	});

	test("rejects an event signed with the wrong secret", async () => {
		const header = await stripe.webhooks.generateTestHeaderStringAsync({
			payload,
			secret: "whsec_wrong",
		});
		await expect(
			createPayments(config, () => stripe).constructWebhookEvent(
				payload,
				header,
				"US",
			),
		).rejects.toThrow();
	});
});

describe("handlePaymentEvent", () => {
	test("calls onPaymentSucceeded for payment_intent.succeeded", async () => {
		const seen: unknown[] = [];
		const event = {
			id: "evt_2",
			type: "payment_intent.succeeded",
			data: {
				object: {
					id: "pi_2",
					amount_received: 500,
					metadata: { business_id: "b", checkout_id: "c", payment_id: "p" },
				},
			},
		} as unknown as Stripe.Event;

		const result = await handlePaymentEvent(event, {
			onPaymentSucceeded: async (p) => {
				seen.push(p);
			},
		});
		expect(result).toBe("handled");
		expect(seen[0]).toMatchObject({
			eventId: "evt_2",
			paymentIntentId: "pi_2",
			amountCents: 500,
		});
	});

	test("ignores other event types", async () => {
		const event = {
			id: "evt_3",
			type: "customer.created",
			data: { object: {} },
		} as unknown as Stripe.Event;
		const result = await handlePaymentEvent(event, {
			onPaymentSucceeded: async () => {},
		});
		expect(result).toBe("ignored");
	});
});

describe("paymentsConfigFromEnv", () => {
	test("throws when a key is missing", () => {
		expect(() => paymentsConfigFromEnv({ STRIPE_SECRET_KEY_US: "sk" })).toThrow(
			/Missing payments env var/,
		);
	});

	test("reads all four values", () => {
		const cfg = paymentsConfigFromEnv({
			STRIPE_SECRET_KEY_US: "sk_us",
			STRIPE_SECRET_KEY_BR: "sk_br",
			STRIPE_WEBHOOK_SECRET_US: "whsec_us",
			STRIPE_WEBHOOK_SECRET_BR: "whsec_br",
		});
		expect(cfg.secretKeys.BR).toBe("sk_br");
		expect(cfg.webhookSecrets.US).toBe("whsec_us");
	});
});
