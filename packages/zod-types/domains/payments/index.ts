import { z } from "zod";

export const paymentStatus = ["pending", "succeeded"] as const;
export type PaymentStatus = (typeof paymentStatus)[number];

export const createPaymentInput = z
	.object({
		/** Amount in cents (USD) or centavos (BRL). Integer only. */
		amountCents: z.number().int().positive(),
		serviceFeeCents: z.number().int().nonnegative().default(0),
		description: z.string().trim().min(1).max(500),
	})
	.refine((v) => v.serviceFeeCents <= v.amountCents, {
		message: "serviceFeeCents cannot exceed amountCents",
		path: ["serviceFeeCents"],
	});

export type CreatePaymentInput = z.input<typeof createPaymentInput>;

export const paymentIntentResponse = z.object({
	paymentId: z.string(),
	clientSecret: z.string().nullable(),
	status: z.enum(paymentStatus),
});
