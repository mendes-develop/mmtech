import { z } from "zod";

export const countrySchema = z.enum(["US", "BR"]);

export const createPaymentIntentInput = z
	.object({
		country: countrySchema,
		/** Amount in the smallest unit (cents for USD, centavos for BRL). */
		amountCents: z.number().int().positive(),
		/** Platform fee taken from the amount, in the same unit. */
		serviceFeeCents: z.number().int().nonnegative().default(0),
		/** Connected Stripe account that receives the funds (acct_...). */
		stripeAccountId: z.string().startsWith("acct_"),
		businessId: z.string().min(1),
		checkoutId: z.string().min(1),
		paymentId: z.string().min(1),
		description: z.string().min(1).max(500),
	})
	.refine((v) => v.serviceFeeCents <= v.amountCents, {
		message: "serviceFeeCents cannot exceed amountCents",
		path: ["serviceFeeCents"],
	});

export type CreatePaymentIntentInput = z.input<typeof createPaymentIntentInput>;
