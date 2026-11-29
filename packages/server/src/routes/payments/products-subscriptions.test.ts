import { describe, expect, jest, test } from "@jest/globals";
import Stripe from "stripe";
import type { PaymentsDTO } from "../../drizzle/payments/payments.dto";
import {
	PaymentError,
	type PaymentsDeps,
	cancelSubscriptionForBusiness,
	checkoutProduct,
	createProductForBusiness,
	handleStripeWebhook,
	startSubscription,
} from "./payments.service";

const keys = {
	secretKey: { US: "sk_test_us", BR: "sk_test_br" },
	webhookSecret: { US: "whsec_us", BR: "whsec_br" },
};

const product = {
	id: "PR_1",
	businessId: "BS_1",
	name: "Monthly box",
	amountCents: 4900,
	serviceFeeCents: 100,
	country: "US",
	currency: "usd",
	interval: null as "month" | null,
	stripePriceId: "price_1",
};

function fakeDto(overrides: Record<string, unknown> = {}) {
	const dto = {
		getBusinessStripeSettings: jest.fn(async () => ({
			stripeAccountId: "acct_1",
			stripeCountry: "US",
		})),
		createPendingPayment: jest.fn(async () => ({ id: "PM_1" })),
		attachPaymentIntent: jest.fn(async () => {}),
		markPaymentSucceeded: jest.fn(async () => {}),
		createProduct: jest.fn(async (args: unknown) => ({
			id: "PR_new",
			...(args as object),
		})),
		getProduct: jest.fn(async () => product),
		createSubscription: jest.fn(async () => ({ id: "SB_1" })),
		getSubscription: jest.fn(async () => undefined),
		updateSubscriptionFromStripe: jest.fn(async () => {}),
		...overrides,
	};
	return dto as unknown as PaymentsDTO &
		Record<string, ReturnType<typeof jest.fn>>;
}

function fakeStripe(extra: Record<string, unknown> = {}) {
	const calls: Record<string, ReturnType<typeof jest.fn>> = {
		paymentIntentsCreate: jest.fn(async () => ({
			id: "pi_1",
			client_secret: "pi_1_secret",
		})),
		productsCreate: jest.fn(async () => ({ id: "prod_1" })),
		pricesCreate: jest.fn(async () => ({ id: "price_new" })),
		customersCreate: jest.fn(async () => ({ id: "cus_1" })),
		subscriptionsCreate: jest.fn(async () => ({
			id: "sub_1",
			status: "incomplete",
			cancel_at_period_end: false,
			latest_invoice: { payment_intent: { client_secret: "pi_sub_secret" } },
		})),
		subscriptionsUpdate: jest.fn(async () => ({
			id: "sub_1",
			status: "active",
			cancel_at_period_end: true,
		})),
	};
	const client = {
		paymentIntents: { create: calls.paymentIntentsCreate },
		products: { create: calls.productsCreate },
		prices: { create: calls.pricesCreate },
		customers: { create: calls.customersCreate },
		subscriptions: {
			create: calls.subscriptionsCreate,
			update: calls.subscriptionsUpdate,
		},
		...extra,
	} as unknown as Stripe;
	return { client, calls };
}

describe("createProductForBusiness", () => {
	test("creates the Stripe product and price, then stores ids with the business currency", async () => {
		const dto = fakeDto();
		const { client, calls } = fakeStripe();
		await createProductForBusiness(
			{ dto, stripeFor: () => client, keys },
			"BS_1",
			{
				name: "Monthly box",
				amountCents: 4900,
				serviceFeeCents: 100,
				interval: "month",
			},
		);
		expect(calls.productsCreate).toHaveBeenCalled();
		expect(calls.pricesCreate.mock.calls[0]?.[0]).toMatchObject({
			unit_amount: 4900,
			currency: "usd",
			recurring: { interval: "month" },
		});
		expect(dto.createProduct).toHaveBeenCalledWith(
			expect.objectContaining({
				stripePriceId: "price_new",
				stripeProductId: "prod_1",
				country: "US",
				currency: "usd",
			}),
		);
	});

	test("409 when the business has no connected account", async () => {
		const dto = fakeDto({
			getBusinessStripeSettings: jest.fn(async () => ({
				stripeAccountId: null,
				stripeCountry: null,
			})),
		});
		const { client, calls } = fakeStripe();
		await expect(
			createProductForBusiness({ dto, stripeFor: () => client, keys }, "BS_1", {
				name: "x",
				amountCents: 100,
			}),
		).rejects.toMatchObject({ status: 409 });
		expect(calls.productsCreate).not.toHaveBeenCalled();
	});

	test("rejects a fee above the price", async () => {
		const dto = fakeDto();
		const { client } = fakeStripe();
		await expect(
			createProductForBusiness({ dto, stripeFor: () => client, keys }, "BS_1", {
				name: "x",
				amountCents: 100,
				serviceFeeCents: 500,
			}),
		).rejects.toThrow();
	});
});

describe("checkoutProduct (public)", () => {
	test("amount and fee come from the product, not the request", async () => {
		const dto = fakeDto();
		const { client, calls } = fakeStripe();
		const result = await checkoutProduct(
			{ dto, stripeFor: () => client, keys },
			"PR_1",
		);
		expect(result.clientSecret).toBe("pi_1_secret");
		expect(calls.paymentIntentsCreate.mock.calls[0]?.[0]).toMatchObject({
			amount: 4900,
			application_fee_amount: 100,
			metadata: { product_id: "PR_1", business_id: "BS_1", payment_id: "PM_1" },
		});
	});

	test("404 for an unknown product", async () => {
		const dto = fakeDto({ getProduct: jest.fn(async () => undefined) });
		const { client } = fakeStripe();
		await expect(
			checkoutProduct({ dto, stripeFor: () => client, keys }, "PR_x"),
		).rejects.toMatchObject({ status: 404 });
	});

	test("400 for a recurring product", async () => {
		const dto = fakeDto({
			getProduct: jest.fn(async () => ({ ...product, interval: "month" })),
		});
		const { client } = fakeStripe();
		await expect(
			checkoutProduct({ dto, stripeFor: () => client, keys }, "PR_1"),
		).rejects.toMatchObject({ status: 400 });
	});

	test("409 when the business country no longer matches the product", async () => {
		const dto = fakeDto({
			getBusinessStripeSettings: jest.fn(async () => ({
				stripeAccountId: "acct_br",
				stripeCountry: "BR",
			})),
		});
		const { client } = fakeStripe();
		await expect(
			checkoutProduct({ dto, stripeFor: () => client, keys }, "PR_1"),
		).rejects.toMatchObject({ status: 409 });
	});
});

describe("startSubscription (public)", () => {
	const monthly = { ...product, interval: "month" as const };

	test("creates customer and subscription with default_incomplete and returns the first invoice secret", async () => {
		const dto = fakeDto({ getProduct: jest.fn(async () => monthly) });
		const { client, calls } = fakeStripe();
		const result = await startSubscription(
			{ dto, stripeFor: () => client, keys },
			"PR_1",
			"buyer@example.com",
		);
		expect(result).toEqual({
			subscriptionId: "SB_1",
			clientSecret: "pi_sub_secret",
			status: "incomplete",
		});
		expect(calls.subscriptionsCreate.mock.calls[0]?.[0]).toMatchObject({
			customer: "cus_1",
			items: [{ price: "price_1" }],
			payment_behavior: "default_incomplete",
			transfer_data: { destination: "acct_1" },
		});
		expect(dto.createSubscription).toHaveBeenCalledWith(
			expect.objectContaining({
				stripeSubscriptionId: "sub_1",
				customerEmail: "buyer@example.com",
			}),
		);
	});

	test("sends the service fee as application_fee_percent (serviceFeeCents / amountCents)", async () => {
		// 100 / 4900 * 100 = 2.0408... -> 2.04
		const dto = fakeDto({ getProduct: jest.fn(async () => monthly) });
		const { client, calls } = fakeStripe();
		await startSubscription(
			{ dto, stripeFor: () => client, keys },
			"PR_1",
			"buyer@example.com",
		);
		expect(calls.subscriptionsCreate.mock.calls[0]?.[0]).toMatchObject({
			application_fee_percent: 2.04,
		});
	});

	test("omits application_fee_percent when the product has no service fee", async () => {
		const dto = fakeDto({
			getProduct: jest.fn(async () => ({
				...monthly,
				serviceFeeCents: 0,
			})),
		});
		const { client, calls } = fakeStripe();
		await startSubscription(
			{ dto, stripeFor: () => client, keys },
			"PR_1",
			"buyer@example.com",
		);
		expect(calls.subscriptionsCreate.mock.calls[0]?.[0]).not.toHaveProperty(
			"application_fee_percent",
		);
	});

	test("400 for a one-time product", async () => {
		const dto = fakeDto();
		const { client } = fakeStripe();
		await expect(
			startSubscription(
				{ dto, stripeFor: () => client, keys },
				"PR_1",
				"a@b.co",
			),
		).rejects.toMatchObject({ status: 400 });
	});
});

describe("cancelSubscriptionForBusiness", () => {
	test("cancels at period end for the owning business", async () => {
		const dto = fakeDto({
			getSubscription: jest.fn(async () => ({
				id: "SB_1",
				businessId: "BS_1",
				country: "US",
				stripeSubscriptionId: "sub_1",
			})),
		});
		const { client, calls } = fakeStripe();
		const result = await cancelSubscriptionForBusiness(
			{ dto, stripeFor: () => client, keys },
			"BS_1",
			"SB_1",
		);
		expect(result).toMatchObject({ cancelAtPeriodEnd: true });
		expect(calls.subscriptionsUpdate).toHaveBeenCalledWith("sub_1", {
			cancel_at_period_end: true,
		});
	});

	test("404 when another business owns the subscription", async () => {
		const dto = fakeDto({
			getSubscription: jest.fn(async () => ({
				id: "SB_1",
				businessId: "BS_OTHER",
				country: "US",
				stripeSubscriptionId: "sub_1",
			})),
		});
		const { client, calls } = fakeStripe();
		await expect(
			cancelSubscriptionForBusiness(
				{ dto, stripeFor: () => client, keys },
				"BS_1",
				"SB_1",
			),
		).rejects.toBeInstanceOf(PaymentError);
		expect(calls.subscriptionsUpdate).not.toHaveBeenCalled();
	});
});

describe("webhook: subscription events", () => {
	const stripe = new Stripe("sk_test_unit");
	const send = async (type: string, object: object) => {
		const payload = JSON.stringify({
			id: "evt_s",
			object: "event",
			type,
			data: { object },
		});
		const signature = await stripe.webhooks.generateTestHeaderStringAsync({
			payload,
			secret: "whsec_us",
		});
		return { payload, signature };
	};

	test("subscription.updated syncs status and cancel flag", async () => {
		const dto = fakeDto();
		const { payload, signature } = await send("customer.subscription.updated", {
			id: "sub_1",
			status: "active",
			cancel_at_period_end: true,
		});
		const result = await handleStripeWebhook(
			{ dto, stripeFor: () => stripe, keys },
			{ country: "US", rawBody: payload, signature },
		);
		expect(result).toBe("subscription_updated");
		expect(dto.updateSubscriptionFromStripe).toHaveBeenCalledWith(
			"sub_1",
			expect.objectContaining({ status: "active", cancelAtPeriodEnd: true }),
		);
	});

	test("subscription.deleted marks it canceled", async () => {
		const dto = fakeDto();
		const { payload, signature } = await send("customer.subscription.deleted", {
			id: "sub_1",
			status: "canceled",
			cancel_at_period_end: false,
		});
		await handleStripeWebhook(
			{ dto, stripeFor: () => stripe, keys },
			{ country: "US", rawBody: payload, signature },
		);
		expect(dto.updateSubscriptionFromStripe).toHaveBeenCalledWith(
			"sub_1",
			expect.objectContaining({ status: "canceled" }),
		);
	});

	test("unknown events are ignored", async () => {
		const dto = fakeDto();
		const { payload, signature } = await send("charge.refunded", {
			id: "ch_1",
		});
		const result = await handleStripeWebhook(
			{ dto, stripeFor: () => stripe, keys },
			{ country: "US", rawBody: payload, signature },
		);
		expect(result).toBe("ignored");
	});
});
