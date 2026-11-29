import type Stripe from "stripe";
import type { PaymentIntentMetadata } from "./client";

export type PaymentSucceeded = {
	eventId: string;
	paymentIntentId: string;
	amountCents: number;
	metadata: PaymentIntentMetadata;
};

/**
 * Route a verified Stripe event. Call this after `constructWebhookEvent`.
 * The handler must be idempotent: Stripe can redeliver the same event,
 * so store `eventId` and skip ones already processed.
 */
export async function handlePaymentEvent(
	event: Stripe.Event,
	handlers: {
		onPaymentSucceeded: (payment: PaymentSucceeded) => Promise<void>;
	},
): Promise<"handled" | "ignored"> {
	if (event.type !== "payment_intent.succeeded") return "ignored";

	const intent = event.data.object as Stripe.PaymentIntent;
	const metadata = intent.metadata as Partial<PaymentIntentMetadata>;
	if (!metadata.payment_id || !metadata.checkout_id || !metadata.business_id) {
		throw new Error(`payment_intent ${intent.id} is missing metadata`);
	}

	await handlers.onPaymentSucceeded({
		eventId: event.id,
		paymentIntentId: intent.id,
		amountCents: intent.amount_received,
		metadata: {
			business_id: metadata.business_id,
			checkout_id: metadata.checkout_id,
			payment_id: metadata.payment_id,
		},
	});
	return "handled";
}
