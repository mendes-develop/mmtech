import nodemailer, { type Transporter } from "nodemailer";

export type SendResult =
	| { ok: true; messageId: string }
	| { ok: false; error: string };

// The only thing the rest of the server should depend on. Swap the provider
// by building a different EmailSender; callers do not change.
export interface EmailSender {
	send(to: string, subject: string, html: string): Promise<SendResult>;
}

type EmailEnv = Record<string, string | undefined>;

// Same SMTP settings as Fasto's email tool: Gmail over STARTTLS on port 587.
export const GMAIL_SMTP = { host: "smtp.gmail.com", port: 587 } as const;

/** Plain HTML email through any nodemailer transporter. */
export function createSmtpSender(
	transporter: Pick<Transporter, "sendMail">,
	from: string,
): EmailSender {
	return {
		async send(to, subject, html) {
			try {
				const info = await transporter.sendMail({ from, to, subject, html });
				return { ok: true, messageId: info.messageId };
			} catch {
				// Do not return the thrown error: SMTP errors can echo account details.
				return { ok: false, error: "Email could not be sent" };
			}
		},
	};
}

/**
 * Gmail sender. Reads EMAIL_ACCOUNT and EMAIL_PASSWORD from the environment.
 * If either is missing it returns a sender that always reports "not configured"
 * and never opens a connection.
 */
export function createGmailSender(env: EmailEnv = process.env): EmailSender {
	const account = env.EMAIL_ACCOUNT;
	const password = env.EMAIL_PASSWORD;

	if (!account || !password) {
		return {
			async send() {
				return {
					ok: false,
					error:
						"Email is not configured (EMAIL_ACCOUNT or EMAIL_PASSWORD is missing)",
				};
			},
		};
	}

	const transporter = nodemailer.createTransport({
		...GMAIL_SMTP,
		auth: { user: account, pass: password },
	});
	return createSmtpSender(transporter, account);
}
