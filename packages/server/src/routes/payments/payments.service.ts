import {
	type PaymentStatus,
	createPaymentInput,
	createProductInput,
} from "@repo/zod-types";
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
		public status: 400 | 404 | 409 | 503,
		message: string,
	) {
		super(message);
	}
}

type Settings = { stripeAccountId: string; country: StripeCountry };

async function requireSettings(
	deps: PaymentsDeps,
	businessId: string,
): Promise<Settings> {
	const row = await deps.dto.getBusinessStripeSettings(businessId);
	if (!row) throw new PaymentError(404, "Business not found");
	if (!row.stripeAccountId || !row.stripeCountry) {
		throw new PaymentError(409, "Business has no connected Stripe account");
	}
	const country = row.stripeCountry as StripeCountry;
	// Checked before any row is written or Stripe is called, so an unconfigured country fails cleanly.
	if (!deps.keys.secretKey[country]) {
		throw new PaymentError(503, NOT_CONFIGURED_MESSAGE);
	}
	return { stripeAccountId: row.stripeAccountId, country };
}

async function getProductOrThrow(dto: PaymentsDTO, productId: string) {
	const product = await dto.getProduct(productId);
	if (!product) throw new PaymentError(404, "Product not found");
	return product;
}

/** Shared by the logged-in charge and the public product checkout. */
async function chargeIntent(
	deps: PaymentsDeps,
	args: Settings & {
		businessId: string;
		amountCents: number;
		serviceFeeCents: number;
		description: string;
		productId?: string;
	},
) {
	const currency = STRIPE_CURRENCY[args.country];
	const created = await deps.dto.createPendingPayment({
		businessId: args.businessId,
		amountCents: args.amountCents,
		serviceFeeCents: args.serviceFeeCents,
		currency,
		description: args.description,
	});
	if (!created) throw new PaymentError(409, "Could not save the payment");
	const payment = created;

	const intent = await deps.stripeFor(args.country).paymentIntents.create({
		amount: args.amountCents,
		currency,
		description: args.description,
		automatic_payment_methods: { enabled: true },
		application_fee_amount: args.serviceFeeCents,
		transfer_data: { destination: args.stripeAccountId },
		on_behalf_of: args.stripeAccountId,
		transfer_group: payment.id,
		metadata: {
			payment_id: payment.id,
			business_id: args.businessId,
			...(args.productId ? { product_id: args.productId } : {}),
		},
	});

	await deps.dto.attachPaymentIntent(payment.id, intent.id);
	return {
		paymentId: payment.id,
		clientSecret: intent.client_secret,
		status: "pending" as PaymentStatus,
	};
}

export async function createPaymentIntentForBusiness(
	deps: PaymentsDeps,
	businessId: string,
	rawInput: unknown,
) {
	const input = createPaymentInput.parse(rawInput);
	const settings = await requireSettings(deps, businessId);
	return chargeIntent(deps, {
		...settings,
		businessId,
		amountCents: input.amountCents,
		serviceFeeCents: input.serviceFeeCents,
		description: input.description,
	});
}

export async function createProductForBusiness(
	deps: PaymentsDeps,
	businessId: string,
	rawInput: unknown,
) {
	const input = createProductInput.parse(rawInput);
	const settings = await requireSettings(deps, businessId);
	const currency = STRIPE_CURRENCY[settings.country];
	const stripe = deps.stripeFor(settings.country);

	const product = await stripe.products.create({
		name: input.name,
		description: input.description,
		metadata: { business_id: businessId },
	});
	const price = await stripe.prices.create({
		product: product.id,
		unit_amount: input.amountCents,
		currency,
		...(input.interval ? { recurring: { interval: input.interval } } : {}),
	});

	return deps.dto.createProduct({
		businessId,
		name: input.name,
		description: input.description ?? null,
		amountCents: input.amountCents,
		serviceFeeCents: input.serviceFeeCents,
		country: settings.country,
		currency,
		interval: input.interval ?? null,
		stripeProductId: product.id,
		stripePriceId: price.id,
	});
}

export function listProductsForBusiness(
	deps: PaymentsDeps,
	businessId: string,
) {
	return deps.dto.listProducts(businessId);
}

/** Public: a customer pays a one-time product. The amount always comes from the product. */
export async function checkoutProduct(deps: PaymentsDeps, productId: string) {
	const product = await getProductOrThrow(deps.dto, productId);
	if (product.interval)
		throw new PaymentError(400, "Recurring products use subscriptions");

	const settings = await requireSettings(deps, product.businessId);
	if (settings.country !== product.country) {
		throw new PaymentError(
			409,
			"Business Stripe country changed since this product was created",
		);
	}

	return chargeIntent(deps, {
		...settings,
		businessId: product.businessId,
		amountCents: product.amountCents,
		serviceFeeCents: product.serviceFeeCents,
		description: product.name,
		productId: product.id,
	});
}

/**
 * Stripe takes the platform fee as a percent of each invoice, so convert the
 * product's flat service fee: serviceFeeCents / amountCents * 100, to 2 decimals.
 */
export function applicationFeePercent(
	serviceFeeCents: number,
	amountCents: number,
): { application_fee_percent?: number } {
	if (serviceFeeCents <= 0 || amountCents <= 0) return {};
	const percent = Math.round((serviceFeeCents / amountCents) * 10000) / 100;
	return { application_fee_percent: percent };
}

function periodEnd(sub: Stripe.Subscription): Date | null {
	const seconds = (sub as Stripe.Subscription & { current_period_end?: number })
		.current_period_end;
	return typeof seconds === "number" ? new Date(seconds * 1000) : null;
}

/** Public: start a monthly subscription. Returns the first invoice's PaymentIntent for the customer to confirm. */
export async function startSubscription(
	deps: PaymentsDeps,
	productId: string,
	email: string,
) {
	const product = await getProductOrThrow(deps.dto, productId);
	if (!product.interval)
		throw new PaymentError(400, "This product is not recurring");

	const settings = await requireSettings(deps, product.businessId);
	if (settings.country !== product.country) {
		throw new PaymentError(
			409,
			"Business Stripe country changed since this product was created",
		);
	}

	const stripe = deps.stripeFor(settings.country);
	const customer = await stripe.customers.create({
		email,
		metadata: { product_id: product.id },
	});
	const sub = await stripe.subscriptions.create({
		customer: customer.id,
		items: [{ price: product.stripePriceId }],
		payment_behavior: "default_incomplete",
		payment_settings: { save_default_payment_method: "on_subscription" },
		expand: ["latest_invoice.payment_intent"],
		transfer_data: { destination: settings.stripeAccountId },
		on_behalf_of: settings.stripeAccountId,
		...applicationFeePercent(product.serviceFeeCents, product.amountCents),
		metadata: { business_id: product.businessId, product_id: product.id },
	});

	const invoice = sub.latest_invoice as Stripe.Invoice | null;
	const intent = (invoice?.payment_intent ??
		null) as Stripe.PaymentIntent | null;

	const created = await deps.dto.createSubscription({
		businessId: product.businessId,
		productId: product.id,
		country: settings.country,
		customerEmail: email,
		stripeCustomerId: customer.id,
		stripeSubscriptionId: sub.id,
		status: sub.status,
		currentPeriodEnd: periodEnd(sub),
		cancelAtPeriodEnd: sub.cancel_at_period_end,
	});

	if (!created) throw new PaymentError(409, "Could not save the subscription");

	return {
		subscriptionId: created.id,
		clientSecret: intent?.client_secret ?? null,
		status: sub.status,
	};
}

export function listSubscriptionsForBusiness(
	deps: PaymentsDeps,
	businessId: string,
) {
	return deps.dto.listSubscriptions(businessId);
}

/** Business-only: cancel at the end of the current period. */
export async function cancelSubscriptionForBusiness(
	deps: PaymentsDeps,
	businessId: string,
	subscriptionId: string,
) {
	const row = await deps.dto.getSubscription(subscriptionId);
	if (!row || row.businessId !== businessId)
		throw new PaymentError(404, "Subscription not found");

	const sub = await deps
		.stripeFor(row.country as StripeCountry)
		.subscriptions.update(row.stripeSubscriptionId, {
			cancel_at_period_end: true,
		});
	await deps.dto.updateSubscriptionFromStripe(row.stripeSubscriptionId, {
		status: sub.status,
		currentPeriodEnd: periodEnd(sub),
		cancelAtPeriodEnd: true,
	});
	return {
		subscriptionId: row.id,
		status: sub.status,
		cancelAtPeriodEnd: true,
	};
}

export async function handleStripeWebhook(
	deps: PaymentsDeps,
	args: { country: StripeCountry; rawBody: string; signature: string },
): Promise<"succeeded" | "subscription_updated" | "ignored"> {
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

	switch (event.type) {
		case "payment_intent.succeeded": {
			const intent = event.data.object as Stripe.PaymentIntent;
			await deps.dto.markPaymentSucceeded(intent.id);
			return "succeeded";
		}
		case "customer.subscription.created":
		case "customer.subscription.updated":
		case "customer.subscription.deleted": {
			const sub = event.data.object as Stripe.Subscription;
			await deps.dto.updateSubscriptionFromStripe(sub.id, {
				status: sub.status,
				currentPeriodEnd: periodEnd(sub),
				cancelAtPeriodEnd: sub.cancel_at_period_end,
			});
			return "subscription_updated";
		}
		default:
			return "ignored";
	}
}
