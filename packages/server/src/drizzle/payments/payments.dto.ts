import { eq } from "drizzle-orm";
import type { DBConnectionFunc } from "../drizzle-client";
import { businessTable } from "../schema";
import { paymentsTable } from "./payments";

export const PaymentsDTO = (db: DBConnectionFunc) => ({
	async getBusinessStripeSettings(businessId: string) {
		const [row] = await db
			.select({
				stripeAccountId: businessTable.stripeAccountId,
				stripeCountry: businessTable.stripeCountry,
			})
			.from(businessTable)
			.where(eq(businessTable.id, businessId));
		return row;
	},

	async createPendingPayment(args: {
		businessId: string;
		amountCents: number;
		serviceFeeCents: number;
		currency: "usd" | "brl";
		description: string;
	}) {
		const [payment] = await db.insert(paymentsTable).values(args).returning();
		return payment;
	},

	async attachPaymentIntent(paymentId: string, paymentIntentId: string) {
		await db
			.update(paymentsTable)
			.set({ stripePaymentIntentId: paymentIntentId })
			.where(eq(paymentsTable.id, paymentId));
	},

	/** Idempotent: a repeated webhook for the same intent sets the same values. */
	async markPaymentSucceeded(paymentIntentId: string) {
		await db
			.update(paymentsTable)
			.set({ status: "succeeded", paidAt: new Date() })
			.where(eq(paymentsTable.stripePaymentIntentId, paymentIntentId));
	},
});

export type PaymentsDTO = ReturnType<typeof PaymentsDTO>;
