import type Stripe from "stripe";

export type Country = "US" | "BR";

/** Stripe currency for each country. */
export const CURRENCY: Record<Country, "usd" | "brl"> = {
	US: "usd",
	BR: "brl",
};

export type StripeFactory = (country: Country) => Stripe;
