import { Heading, Text } from "@react-email/components";
import { z } from "zod";
import { type RenderedEmail, renderEmail } from "../render";
import { appName, expiresIn } from "../schema";
import { Footnote, Layout, Paragraph } from "./layout";

export const loginCodeSchema = z.object({
	appName,
	// Exactly six digits, as sent to the user. Nothing else is accepted.
	code: z.string().regex(/^\d{6}$/, "Code must be 6 digits"),
	expiresIn: expiresIn("10 minutes"),
});
export type LoginCodeInput = z.input<typeof loginCodeSchema>;

function LoginCode({
	appName,
	code,
	expiresIn,
}: z.output<typeof loginCodeSchema>) {
	return (
		<Layout preview={`Your ${appName} sign-in code`}>
			<Heading as="h2">Your sign-in code</Heading>
			<Paragraph>Use this code to sign in to {appName}:</Paragraph>
			<Text
				style={{
					fontSize: "32px",
					fontWeight: "bold",
					letterSpacing: "6px",
					margin: "16px 0",
					color: "#111111",
				}}
			>
				{code}
			</Text>
			<Paragraph>
				The code expires in {expiresIn}. Don't share it with anyone.
			</Paragraph>
			<Footnote>
				If you didn't try to sign in, you can ignore this email.
			</Footnote>
		</Layout>
	);
}

export async function renderLoginCode(
	input: LoginCodeInput,
): Promise<RenderedEmail> {
	const props = loginCodeSchema.parse(input);
	return renderEmail(
		<LoginCode {...props} />,
		`Your ${props.appName} sign-in code`,
	);
}
