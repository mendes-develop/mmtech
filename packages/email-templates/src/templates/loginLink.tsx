import { Heading } from "@react-email/components";
import { z } from "zod";
import { type RenderedEmail, renderEmail } from "../render";
import { appName, expiresIn, link } from "../schema";
import { ActionButton, Footnote, Layout, Paragraph } from "./layout";

export const loginLinkSchema = z.object({
	appName,
	url: link,
	expiresIn: expiresIn("10 minutes"),
});
export type LoginLinkInput = z.input<typeof loginLinkSchema>;

function LoginLink({
	appName,
	url,
	expiresIn,
}: z.output<typeof loginLinkSchema>) {
	return (
		<Layout preview={`Your ${appName} sign-in link`}>
			<Heading as="h2">Sign in to {appName}</Heading>
			<Paragraph>Click the button below to sign in.</Paragraph>
			<ActionButton href={url}>Sign in</ActionButton>
			<Paragraph>This link expires in {expiresIn}.</Paragraph>
			<Footnote>
				If you didn't try to sign in, you can ignore this email. Link: {url}
			</Footnote>
		</Layout>
	);
}

export async function renderLoginLink(
	input: LoginLinkInput,
): Promise<RenderedEmail> {
	const props = loginLinkSchema.parse(input);
	return renderEmail(
		<LoginLink {...props} />,
		`Your ${props.appName} sign-in link`,
	);
}
