import type { Context } from "hono";

export const NO_BUSINESS_MESSAGE =
	"This account has no business yet. Create a business before using payments.";

/**
 * Sent when a logged-in account has no business, so it cannot use payments.
 * 403, not 401: the login is valid, the account just lacks a business.
 */
export function noBusinessResponse(c: Context) {
	return c.json({ error: { message: NO_BUSINESS_MESSAGE } }, 403);
}
