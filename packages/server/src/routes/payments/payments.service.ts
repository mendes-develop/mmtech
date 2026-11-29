import { type PaymentStatus, createPaymentInput } from "@repo/zod-types";
import type Stripe from "stripe";
import type { PaymentsDTO } from "../../drizzle/payments/payments.dto";
import {
	STRIPE_CURRENCY,
	type StripeCountry,
	type StripeFor,
	type StripeKeys,
	verifyStripeWebhook,
} from "../../stripe";

export type PaymentsDeps = {
	dto: PaymentsDTO;
	stripeFor: StripeFor;
	keys: StripeKeys;
};

export const NOT_CONFIGURED_MESSAGE =
	"Payments are not configured for this country";

export class PaymentError extends Error {
	constructor(
		public status: 404 | 409 | 503,
		message: string,
	) {
		super(message);
	}
}

export async function createPaymentIntentForBusiness(
	deps: PaymentsDeps,
	businessId: string,
	rawInput: unknown,
): Promise<{
	paymentId: string;
	clientSecret: string | null;
	status: PaymentStatus;
}> {
	const input = createPaymentInput.parse(rawInput);

	const settings = await deps.dto.getBusinessStripeSettings(businessId);
	if (!settings) throw new PaymentError(404, "Business not found");
	if (!settings.stripeAccountId || !settings.stripeCountry) {
		throw new PaymentError(409, "Business has no connected Stripe account");
	}

	const country = settings.stripeCountry as StripeCountry;
	// Checked before any row is written, so an unconfigured country leaves no pending payment.
	if (!deps.keys.secretKey[country]) {
		throw new PaymentError(503, NOT_CONFIGURED_MESSAGE);
	}
	const currency = STRIPE_CURRENCY[country];

	// Save first so every charge attempt has a row, then create the intent.
	const created = await deps.dto.createPendingPayment({
		businessId,
		amountCents: input.amountCents,
		serviceFeeCents: input.serviceFeeCents,
		currency,
		description: input.description,
	});
	if (!created) throw new PaymentError(409, "Could not save the payment");
	const payment = created;

	const intent: Stripe.PaymentIntent = await deps
		.stripeFor(country)
		.paymentIntents.create({
			amount: input.amountCents,
			currency,
			description: input.description,
			automatic_payment_methods: { enabled: true },
			application_fee_amount: input.serviceFeeCents,
			transfer_data: { destination: settings.stripeAccountId },
			on_behalf_of: settings.stripeAccountId,
			transfer_group: payment.id,
			metadata: { payment_id: payment.id, business_id: businessId },
		});

	await deps.dto.attachPaymentIntent(payment.id, intent.id);

	return {
		paymentId: payment.id,
		clientSecret: intent.client_secret,
		status: "pending",
	};
}

export async function handleStripeWebhook(
	deps: PaymentsDeps,
	args: { country: StripeCountry; rawBody: string; signature: string },
): Promise<"succeeded" | "ignored"> {
	const webhookSecret = deps.keys.webhookSecret[args.country];
	if (!webhookSecret || !deps.keys.secretKey[args.country]) {
		throw new PaymentError(503, NOT_CONFIGURED_MESSAGE);
	}
	const event = await verifyStripeWebhook(
		deps.stripeFor(args.country),
		args.rawBody,
		args.signature,
		webhookSecret,
	);

	if (event.type !== "payment_intent.succeeded") return "ignored";

	const intent = event.data.object as Stripe.PaymentIntent;
	await deps.dto.markPaymentSucceeded(intent.id);
	return "succeeded";
}
