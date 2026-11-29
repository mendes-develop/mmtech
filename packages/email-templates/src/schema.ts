import { z } from "zod";

// Shared prop rules. Links and codes always come in as props.
export const appName = z.string().min(1).default("mmtech");
export const name = z.string().min(1).optional();
export const link = z.string().url();
export const expiresIn = (fallback: string) =>
	z.string().min(1).default(fallback);
