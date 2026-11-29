import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import nodemailer from "nodemailer";
import { GMAIL_SMTP, createGmailSender, createSmtpSender } from "./email";

// No test sends real email: nodemailer is replaced by a mock, and the
// transporter used by createSmtpSender is a mock object too.
jest.mock("nodemailer", () => ({
	__esModule: true,
	default: { createTransport: jest.fn() },
}));

const createTransport = nodemailer.createTransport as unknown as jest.Mock;

beforeEach(() => {
	createTransport.mockReset();
});

describe("createSmtpSender", () => {
	test("sends plain HTML with the given from, to, subject and html", async () => {
		const sendMail = jest.fn(async () => ({ messageId: "<m1@test>" }));
		const sender = createSmtpSender({ sendMail } as never, "from@test.dev");

		const result = await sender.send("to@test.dev", "Hello", "<p>Hi</p>");

		expect(result).toEqual({ ok: true, messageId: "<m1@test>" });
		expect(sendMail).toHaveBeenCalledWith({
			from: "from@test.dev",
			to: "to@test.dev",
			subject: "Hello",
			html: "<p>Hi</p>",
		});
	});

	test("returns ok false without the error text when sending fails", async () => {
		const sendMail = jest.fn(async () => {
			throw new Error("535 auth failed for user, pass hunter2");
		});
		const sender = createSmtpSender({ sendMail } as never, "from@test.dev");

		const result = await sender.send("to@test.dev", "Hello", "<p>Hi</p>");

		expect(result).toEqual({ ok: false, error: "Email could not be sent" });
		expect(JSON.stringify(result)).not.toContain("hunter2");
	});
});

describe("createGmailSender", () => {
	test("uses Gmail SMTP on port 587 with the account from the environment", async () => {
		const sendMail = jest.fn(async () => ({ messageId: "<m2@test>" }));
		createTransport.mockReturnValue({ sendMail });

		const sender = createGmailSender({
			EMAIL_ACCOUNT: "sender@gmail.test",
			EMAIL_PASSWORD: "app-password",
		});

		expect(createTransport).toHaveBeenCalledWith({
			host: "smtp.gmail.com",
			port: 587,
			auth: { user: "sender@gmail.test", pass: "app-password" },
		});
		expect(GMAIL_SMTP).toEqual({ host: "smtp.gmail.com", port: 587 });

		const result = await sender.send("to@test.dev", "Hi", "<p>x</p>");
		expect(result).toEqual({ ok: true, messageId: "<m2@test>" });
		expect(sendMail).toHaveBeenCalledWith(
			expect.objectContaining({ from: "sender@gmail.test", to: "to@test.dev" }),
		);
	});

	test.each([
		["EMAIL_ACCOUNT missing", { EMAIL_PASSWORD: "app-password" }],
		["EMAIL_PASSWORD missing", { EMAIL_ACCOUNT: "sender@gmail.test" }],
		["both missing", {}],
	])(
		"reports not configured and opens no connection when %s",
		async (_, env) => {
			const sender = createGmailSender(env);

			const result = await sender.send("to@test.dev", "Hi", "<p>x</p>");

			expect(result.ok).toBe(false);
			expect(createTransport).not.toHaveBeenCalled();
		},
	);
});
