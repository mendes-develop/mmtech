import { Heading } from "@react-email/components";
import { z } from "zod";
import { type RenderedEmail, renderEmail } from "../render";
import { appName, link, name } from "../schema";
import { ActionButton, Footnote, Layout, Paragraph } from "./layout";

export const welcomeSchema = z.object({
	appName,
	name,
	url: link,
});
export type WelcomeInput = z.input<typeof welcomeSchema>;

function Welcome({ appName, name, url }: z.output<typeof welcomeSchema>) {
	return (
		<Layout preview={`Thanks for joining ${appName}`}>
			<Heading as="h2">Welcome to {appName}</Heading>
			<Paragraph>{name ? `Hi ${name},` : "Hi,"}</Paragraph>
			<Paragraph>
				Thanks for joining {appName}. Your account is ready. Sign in with your
				email and password to get started.
			</Paragraph>
			<ActionButton href={url}>Open {appName}</ActionButton>
			<Footnote>
				If the button doesn't work, copy this link into your browser: {url}
			</Footnote>
		</Layout>
	);
}

export async function renderWelcome(
	input: WelcomeInput,
): Promise<RenderedEmail> {
	const props = welcomeSchema.parse(input);
	return renderEmail(<Welcome {...props} />, `Welcome to ${props.appName}`);
}
