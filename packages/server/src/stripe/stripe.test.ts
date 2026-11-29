import { describe, expect, test } from "@jest/globals";
import Stripe from "stripe";
import {
	STRIPE_CURRENCY,
	stripeClientFor,
	stripeKeysFromEnv,
	verifyStripeWebhook,
} from ".";

describe("stripeKeysFromEnv", () => {
	test("leaves a missing country's keys undefined instead of throwing", () => {
		const keys = stripeKeysFromEnv({ STRIPE_SECRET_KEY_US: "sk" });
		expect(keys.secretKey.US).toBe("sk");
		expect(keys.secretKey.BR).toBeUndefined();
		expect(keys.webhookSecret.US).toBeUndefined();
	});

	test("treats an empty value as missing", () => {
		const keys = stripeKeysFromEnv({ STRIPE_SECRET_KEY_BR: "" });
		expect(keys.secretKey.BR).toBeUndefined();
	});

	test("stripeClientFor throws only for the country that has no key", () => {
		const keys = stripeKeysFromEnv({ STRIPE_SECRET_KEY_US: "sk_test_us" });
		const stripeFor = stripeClientFor(keys);
		expect(stripeFor("US")).toBeDefined();
		expect(() => stripeFor("BR")).toThrow("Missing Stripe secret key for BR");
	});

	test("reads both countries", () => {
		const keys = stripeKeysFromEnv({
			STRIPE_SECRET_KEY_US: "sk_us",
			STRIPE_SECRET_KEY_BR: "sk_br",
			STRIPE_WEBHOOK_SECRET_US: "whsec_us",
			STRIPE_WEBHOOK_SECRET_BR: "whsec_br",
		});
		expect(keys.secretKey.BR).toBe("sk_br");
		expect(keys.webhookSecret.US).toBe("whsec_us");
	});
});

describe("currency", () => {
	test("US is usd, BR is brl", () => {
		expect(STRIPE_CURRENCY).toEqual({ US: "usd", BR: "brl" });
	});
});

describe("verifyStripeWebhook", () => {
	const stripe = new Stripe("sk_test_unit");
	const payload = JSON.stringify({
		id: "evt_1",
		object: "event",
		type: "payment_intent.succeeded",
		data: { object: {} },
	});

	test("accepts a correctly signed body", async () => {
		const header = await stripe.webhooks.generateTestHeaderStringAsync({
			payload,
			secret: "whsec_ok",
		});
		const event = await verifyStripeWebhook(
			stripe,
			payload,
			header,
			"whsec_ok",
		);
		expect(event.id).toBe("evt_1");
	});

	test("rejects a body signed with another secret", async () => {
		const header = await stripe.webhooks.generateTestHeaderStringAsync({
			payload,
			secret: "whsec_other",
		});
		await expect(
			verifyStripeWebhook(stripe, payload, header, "whsec_ok"),
		).rejects.toThrow();
	});

	test("rejects a tampered body", async () => {
		const header = await stripe.webhooks.generateTestHeaderStringAsync({
			payload,
			secret: "whsec_ok",
		});
		await expect(
			verifyStripeWebhook(
				stripe,
				payload.replace("evt_1", "evt_2"),
				header,
				"whsec_ok",
			),
		).rejects.toThrow();
	});
});
