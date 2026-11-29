import { relations } from "drizzle-orm";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { businessTable } from "../schema";
import { genEntityId } from "../utils";

export const productsTable = sqliteTable("products", {
	id: text("id", { length: 128 })
		.$defaultFn(() => genEntityId("PR"))
		.primaryKey(),
	businessId: text("business_id")
		.notNull()
		.references(() => businessTable.id, { onDelete: "cascade" }),
	name: text("name").notNull(),
	description: text("description"),
	amountCents: integer("amount_cents").notNull(),
	serviceFeeCents: integer("service_fee_cents").notNull().default(0),
	country: text("country", { enum: ["US", "BR"] }).notNull(),
	currency: text("currency", { enum: ["usd", "brl"] }).notNull(),
	interval: text("interval", { enum: ["month"] }),
	stripeProductId: text("stripe_product_id").notNull(),
	stripePriceId: text("stripe_price_id").notNull().unique(),
	createdAt: integer("created_at", { mode: "timestamp" })
		.notNull()
		.$defaultFn(() => new Date()),
	updatedAt: integer("updated_at", { mode: "timestamp" }).$onUpdate(
		() => new Date(),
	),
});

export const productsRelations = relations(productsTable, ({ one }) => ({
	business: one(businessTable, {
		fields: [productsTable.businessId],
		references: [businessTable.id],
	}),
}));
