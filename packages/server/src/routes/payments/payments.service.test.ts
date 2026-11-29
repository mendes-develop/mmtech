import { describe, expect, jest, test } from "@jest/globals";
import Stripe from "stripe";
import type { PaymentsDTO } from "../../drizzle/payments/payments.dto";
import {
	PaymentError,
	type PaymentsDeps,
	createPaymentIntentForBusiness,
	handleStripeWebhook,
} from "./payments.service";

const keys = {
	secretKey: { US: "sk_us", BR: "sk_br" },
	webhookSecret: { US: "whsec_us", BR: "whsec_br" },
};

function fakeDto(overrides: Partial<Record<keyof PaymentsDTO, unknown>> = {}) {
	const dto = {
		getBusinessStripeSettings: jest.fn(async () => ({
			stripeAccountId: "acct_1",
			stripeCountry: "US",
		})),
		createPendingPayment: jest.fn(async () => ({ id: "PM_1" })),
		attachPaymentIntent: jest.fn(async () => {}),
		markPaymentSucceeded: jest.fn(async () => {}),
		...overrides,
	};
	return dto as unknown as PaymentsDTO &
		Record<string, ReturnType<typeof jest.fn>>;
}

function fakeStripe() {
	const create = jest.fn(async (_params: unknown) => ({
		id: "pi_1",
		client_secret: "pi_1_secret",
	}));
	const client = { paymentIntents: { create } } as unknown as Stripe;
	return { client, create };
}

describe("createPaymentIntentForBusiness", () => {
	test("saves a pending row, creates the intent with the fee, and attaches the intent id", async () => {
		const dto = fakeDto();
		const { client, create } = fakeStripe();
		const deps: PaymentsDeps = { dto, stripeFor: () => client, keys };

		const result = await createPaymentIntentForBusiness(deps, "BS_1", {
			amountCents: 2000,
			serviceFeeCents: 100,
			description: "Table 4",
		});

		expect(result).toEqual({
			paymentId: "PM_1",
			clientSecret: "pi_1_secret",
			status: "pending",
		});
		expect(dto.createPendingPayment).toHaveBeenCalledWith(
			expect.objectContaining({
				businessId: "BS_1",
				amountCents: 2000,
				serviceFeeCents: 100,
				currency: "usd",
			}),
		);
		expect(create.mock.calls[0]?.[0]).toMatchObject({
			amount: 2000,
			currency: "usd",
			application_fee_amount: 100,
			transfer_data: { destination: "acct_1" },
			on_behalf_of: "acct_1",
			transfer_group: "PM_1",
			metadata: { payment_id: "PM_1", business_id: "BS_1" },
		});
		expect(dto.attachPaymentIntent).toHaveBeenCalledWith("PM_1", "pi_1");
	});

	test("uses BRL for a Brazilian business and the BR client", async () => {
		const dto = fakeDto({
			getBusinessStripeSettings: jest.fn(async () => ({
				stripeAccountId: "acct_br",
				stripeCountry: "BR",
			})),
		});
		const us = fakeStripe();
		const br = fakeStripe();
		await createPaymentIntentForBusiness(
			{ dto, stripeFor: (c) => (c === "BR" ? br.client : us.client), keys },
			"BS_2",
			{ amountCents: 500, serviceFeeCents: 0, description: "x" },
		);
		expect(br.create.mock.calls[0]?.[0]).toMatchObject({ currency: "brl" });
		expect(us.create).not.toHaveBeenCalled();
	});

	test("409 when the business has no connected account, and no row is created", async () => {
		const dto = fakeDto({
			getBusinessStripeSettings: jest.fn(async () => ({
				stripeAccountId: null,
				stripeCountry: null,
			})),
		});
		const { client } = fakeStripe();
		const err = await createPaymentIntentForBusiness(
			{ dto, stripeFor: () => client, keys },
			"BS_3",
			{
				amountCents: 500,
				description: "x",
			},
		).catch((e) => e);
		expect(err).toBeInstanceOf(PaymentError);
		expect((err as PaymentError).status).toBe(409);
		expect(dto.createPendingPayment).not.toHaveBeenCalled();
	});

	test("404 when the business does not exist", async () => {
		const dto = fakeDto({
			getBusinessStripeSettings: jest.fn(async () => undefined),
		});
		const { client } = fakeStripe();
		await expect(
			createPaymentIntentForBusiness(
				{ dto, stripeFor: () => client, keys },
				"BS_x",
				{ amountCents: 500, description: "x" },
			),
		).rejects.toMatchObject({ status: 404 });
	});

	test("rejects a fee above the amount before touching the database", async () => {
		const dto = fakeDto();
		const { client } = fakeStripe();
		await expect(
			createPaymentIntentForBusiness(
				{ dto, stripeFor: () => client, keys },
				"BS_1",
				{
					amountCents: 100,
					serviceFeeCents: 200,
					description: "x",
				},
			),
		).rejects.toThrow();
		expect(dto.getBusinessStripeSettings).not.toHaveBeenCalled();
	});

	test("rejects a non-integer amount", async () => {
		const dto = fakeDto();
		const { client } = fakeStripe();
		await expect(
			createPaymentIntentForBusiness(
				{ dto, stripeFor: () => client, keys },
				"BS_1",
				{ amountCents: 9.5, description: "x" },
			),
		).rejects.toThrow();
	});
});

describe("handleStripeWebhook", () => {
	const stripe = new Stripe("sk_test_unit");
	const payloadFor = (type: string) =>
		JSON.stringify({
			id: "evt_9",
			object: "event",
			type,
			data: { object: { id: "pi_9", object: "payment_intent" } },
		});

	test("marks the payment succeeded on payment_intent.succeeded", async () => {
		const dto = fakeDto();
		const payload = payloadFor("payment_intent.succeeded");
		const signature = await stripe.webhooks.generateTestHeaderStringAsync({
			payload,
			secret: "whsec_us",
		});
		const result = await handleStripeWebhook(
			{ dto, stripeFor: () => stripe, keys },
			{ country: "US", rawBody: payload, signature },
		);
		expect(result).toBe("succeeded");
		expect(dto.markPaymentSucceeded).toHaveBeenCalledWith("pi_9");
	});

	test("ignores other event types", async () => {
		const dto = fakeDto();
		const payload = payloadFor("customer.created");
		const signature = await stripe.webhooks.generateTestHeaderStringAsync({
			payload,
			secret: "whsec_us",
		});
		const result = await handleStripeWebhook(
			{ dto, stripeFor: () => stripe, keys },
			{ country: "US", rawBody: payload, signature },
		);
		expect(result).toBe("ignored");
		expect(dto.markPaymentSucceeded).not.toHaveBeenCalled();
	});

	test("rejects a bad signature without touching the database", async () => {
		const dto = fakeDto();
		const payload = payloadFor("payment_intent.succeeded");
		const signature = await stripe.webhooks.generateTestHeaderStringAsync({
			payload,
			secret: "whsec_forged",
		});
		await expect(
			handleStripeWebhook(
				{ dto, stripeFor: () => stripe, keys },
				{ country: "US", rawBody: payload, signature },
			),
		).rejects.toThrow();
		expect(dto.markPaymentSucceeded).not.toHaveBeenCalled();
	});
});
