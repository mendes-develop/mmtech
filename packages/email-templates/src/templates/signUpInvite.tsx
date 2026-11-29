import { Heading } from "@react-email/components";
import { z } from "zod";
import { type RenderedEmail, renderEmail } from "../render";
import { appName, link, name } from "../schema";
import { ActionButton, Footnote, Layout, Paragraph } from "./layout";

export const signUpInviteSchema = z.object({
	appName,
	name,
	inviterName: z.string().min(1).optional(),
	url: link,
});
export type SignUpInviteInput = z.input<typeof signUpInviteSchema>;

function SignUpInvite({
	appName,
	name,
	inviterName,
	url,
}: z.output<typeof signUpInviteSchema>) {
	const who = inviterName ? `${inviterName} invited you` : "You're invited";
	return (
		<Layout preview={`You're invited to ${appName}`}>
			<Heading as="h2">You're invited to {appName}</Heading>
			<Paragraph>{name ? `Hi ${name},` : "Hi,"}</Paragraph>
			<Paragraph>
				{who} to join {appName}. Confirm your email and set up your account with
				the button below.
			</Paragraph>
			<ActionButton href={url}>Confirm email</ActionButton>
			<Footnote>
				If you weren't expecting this invitation, you can ignore this email.
				Link: {url}
			</Footnote>
		</Layout>
	);
}

export async function renderSignUpInvite(
	input: SignUpInviteInput,
): Promise<RenderedEmail> {
	const props = signUpInviteSchema.parse(input);
	return renderEmail(
		<SignUpInvite {...props} />,
		`You're invited to ${props.appName}`,
	);
}
