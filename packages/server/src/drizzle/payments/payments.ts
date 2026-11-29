import { relations } from "drizzle-orm";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { businessTable } from "../schema";
import { genEntityId } from "../utils";

export const paymentsTable = sqliteTable("payments", {
	id: text("id", { length: 128 })
		.$defaultFn(() => genEntityId("PM"))
		.primaryKey(),
	businessId: text("business_id")
		.notNull()
		.references(() => businessTable.id, { onDelete: "cascade" }),
	amountCents: integer("amount_cents").notNull(),
	serviceFeeCents: integer("service_fee_cents").notNull().default(0),
	currency: text("currency", { enum: ["usd", "brl"] }).notNull(),
	description: text("description").notNull(),
	status: text("status", { enum: ["pending", "succeeded"] })
		.notNull()
		.default("pending"),
	stripePaymentIntentId: text("stripe_payment_intent_id").unique(),
	paidAt: integer("paid_at", { mode: "timestamp" }),
	createdAt: integer("created_at", { mode: "timestamp" })
		.notNull()
		.$defaultFn(() => new Date()),
	updatedAt: integer("updated_at", { mode: "timestamp" }).$onUpdate(
		() => new Date(),
	),
});

export const paymentsRelations = relations(paymentsTable, ({ one }) => ({
	business: one(businessTable, {
		fields: [paymentsTable.businessId],
		references: [businessTable.id],
	}),
}));
