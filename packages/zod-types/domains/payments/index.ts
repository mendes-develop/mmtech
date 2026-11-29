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

export const createProductInput = z
	.object({
		name: z.string().trim().min(1).max(120),
		description: z.string().trim().max(500).optional(),
		/** Price in cents (USD) or centavos (BRL). Integer only. */
		amountCents: z.number().int().positive(),
		serviceFeeCents: z.number().int().nonnegative().default(0),
		/** Omit for a one-time product. "month" makes it a subscription product. */
		interval: z.enum(["month"]).optional(),
	})
	.refine((v) => v.serviceFeeCents <= v.amountCents, {
		message: "serviceFeeCents cannot exceed amountCents",
		path: ["serviceFeeCents"],
	});

export type CreateProductInput = z.input<typeof createProductInput>;

export const startSubscriptionInput = z.object({
	email: z.string().trim().email().max(254),
});
