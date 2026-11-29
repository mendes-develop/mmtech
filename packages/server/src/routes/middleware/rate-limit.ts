import type { Context, MiddlewareHandler } from "hono";

type Bucket = { count: number; resetAt: number };

const SWEEP_AT = 10_000;

/**
 * Fixed-window counter per key. State lives in this process's memory, so the
 * limit is per instance: N instances allow up to N * limit requests per window.
 */
export function createFixedWindowLimiter(options: {
	limit: number;
	windowMs: number;
	now?: () => number;
}) {
	const buckets = new Map<string, Bucket>();
	const now = options.now ?? Date.now;

	return (key: string): { allowed: boolean; retryAfterSeconds: number } => {
		const time = now();
		if (buckets.size > SWEEP_AT) {
			for (const [k, b] of buckets) if (b.resetAt <= time) buckets.delete(k);
		}

		let bucket = buckets.get(key);
		if (!bucket || bucket.resetAt <= time) {
			bucket = { count: 0, resetAt: time + options.windowMs };
			buckets.set(key, bucket);
		}
		bucket.count += 1;

		return {
			allowed: bucket.count <= options.limit,
			retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - time) / 1000)),
		};
	};
}

/**
 * The client IP as the edge proxy saw it. A proxy appends to X-Forwarded-For,
 * so the rightmost entry is the proxy's view. The leftmost entry can be forged.
 */
export function clientIp(c: Context): string {
	const forwarded = c.req.header("x-forwarded-for");
	if (forwarded) {
		const parts = forwarded
			.split(",")
			.map((p) => p.trim())
			.filter(Boolean);
		const last = parts.at(-1);
		if (last) return last;
	}
	return c.req.header("x-real-ip") || "unknown";
}

export function rateLimit(
	limiter: ReturnType<typeof createFixedWindowLimiter>,
): MiddlewareHandler {
	return async (c, next) => {
		const result = limiter(clientIp(c));
		if (!result.allowed) {
			c.header("Retry-After", String(result.retryAfterSeconds));
			return c.json(
				{ error: { message: "Too many requests, try again later" } },
				429,
			);
		}
		await next();
	};
}
