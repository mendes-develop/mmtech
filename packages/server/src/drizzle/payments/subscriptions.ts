import { relations } from "drizzle-orm";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { businessTable } from "../schema";
import { genEntityId } from "../utils";
import { productsTable } from "./products";

export const subscriptionsTable = sqliteTable("subscriptions", {
	id: text("id", { length: 128 })
		.$defaultFn(() => genEntityId("SB"))
		.primaryKey(),
	businessId: text("business_id")
		.notNull()
		.references(() => businessTable.id, { onDelete: "cascade" }),
	productId: text("product_id")
		.notNull()
		.references(() => productsTable.id, { onDelete: "cascade" }),
	country: text("country", { enum: ["US", "BR"] }).notNull(),
	customerEmail: text("customer_email").notNull(),
	stripeCustomerId: text("stripe_customer_id").notNull(),
	stripeSubscriptionId: text("stripe_subscription_id").notNull().unique(),
	status: text("status").notNull(),
	currentPeriodEnd: integer("current_period_end", { mode: "timestamp" }),
	cancelAtPeriodEnd: integer("cancel_at_period_end", { mode: "boolean" })
		.notNull()
		.default(false),
	createdAt: integer("created_at", { mode: "timestamp" })
		.notNull()
		.$defaultFn(() => new Date()),
	updatedAt: integer("updated_at", { mode: "timestamp" }).$onUpdate(
		() => new Date(),
	),
});

export const subscriptionsRelations = relations(
	subscriptionsTable,
	({ one }) => ({
		product: one(productsTable, {
			fields: [subscriptionsTable.productId],
			references: [productsTable.id],
		}),
	}),
);
