import { desc, eq } from "drizzle-orm";
import type { DBConnectionFunc } from "../drizzle-client";
import { businessTable } from "../schema";
import { paymentsTable } from "./payments";
import { productsTable } from "./products";
import { subscriptionsTable } from "./subscriptions";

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

	async createProduct(args: typeof productsTable.$inferInsert) {
		const [product] = await db.insert(productsTable).values(args).returning();
		return product;
	},

	async listProducts(businessId: string) {
		return db
			.select()
			.from(productsTable)
			.where(eq(productsTable.businessId, businessId))
			.orderBy(desc(productsTable.createdAt));
	},

	async getProduct(productId: string) {
		const [product] = await db
			.select()
			.from(productsTable)
			.where(eq(productsTable.id, productId));
		return product;
	},

	async createSubscription(args: typeof subscriptionsTable.$inferInsert) {
		const [row] = await db.insert(subscriptionsTable).values(args).returning();
		return row;
	},

	async listSubscriptions(businessId: string) {
		return db
			.select()
			.from(subscriptionsTable)
			.where(eq(subscriptionsTable.businessId, businessId))
			.orderBy(desc(subscriptionsTable.createdAt));
	},

	async getSubscription(subscriptionId: string) {
		const [row] = await db
			.select()
			.from(subscriptionsTable)
			.where(eq(subscriptionsTable.id, subscriptionId));
		return row;
	},

	/** Keeps the local row in step with Stripe. Idempotent. */
	async updateSubscriptionFromStripe(
		stripeSubscriptionId: string,
		patch: {
			status: string;
			currentPeriodEnd: Date | null;
			cancelAtPeriodEnd: boolean;
		},
	) {
		await db
			.update(subscriptionsTable)
			.set(patch)
			.where(eq(subscriptionsTable.stripeSubscriptionId, stripeSubscriptionId));
	},
});

export type PaymentsDTO = ReturnType<typeof PaymentsDTO>;
