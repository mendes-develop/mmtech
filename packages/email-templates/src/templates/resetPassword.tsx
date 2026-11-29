import { Heading } from "@react-email/components";
import { z } from "zod";
import { type RenderedEmail, renderEmail } from "../render";
import { appName, expiresIn, link, name } from "../schema";
import { ActionButton, Footnote, Layout, Paragraph } from "./layout";

export const resetPasswordSchema = z.object({
	appName,
	name,
	url: link,
	expiresIn: expiresIn("1 hour"),
});
export type ResetPasswordInput = z.input<typeof resetPasswordSchema>;

function ResetPassword({
	appName,
	name,
	url,
	expiresIn,
}: z.output<typeof resetPasswordSchema>) {
	return (
		<Layout preview="Reset your password">
			<Heading as="h2">Reset your password</Heading>
			<Paragraph>{name ? `Hi ${name},` : "Hi,"}</Paragraph>
			<Paragraph>
				We got a request to reset the password for your {appName} account. Use
				the button below to choose a new one.
			</Paragraph>
			<ActionButton href={url}>Reset password</ActionButton>
			<Paragraph>This link expires in {expiresIn}.</Paragraph>
			<Footnote>
				If you didn't ask for this, you can ignore this email. Your password
				won't change. Link: {url}
			</Footnote>
		</Layout>
	);
}

export async function renderResetPassword(
	input: ResetPasswordInput,
): Promise<RenderedEmail> {
	const props = resetPasswordSchema.parse(input);
	return renderEmail(
		<ResetPassword {...props} />,
		`Reset your ${props.appName} password`,
	);
}
