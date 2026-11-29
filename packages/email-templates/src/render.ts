import { render, toPlainText } from "@react-email/render";
import type { ReactElement } from "react";

export type RenderedEmail = {
	subject: string;
	html: string;
	/** Plain text with no HTML tags. Links are kept as their URLs. */
	text: string;
};

export async function renderEmail(
	element: ReactElement,
	subject: string,
): Promise<RenderedEmail> {
	const html = await render(element);
	return { subject, html, text: toPlainText(html) };
}
