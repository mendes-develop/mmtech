import { describe, expect, test } from "@jest/globals";
import {
	renderLoginCode,
	renderLoginLink,
	renderResetPassword,
	renderSignUpInvite,
	renderWelcome,
} from "../index";

const URL_SAMPLE = "https://app.example.test/confirm?token=abc123";
const TAG = /<\/?[a-z][^>]*>/i;

describe("welcome", () => {
	test("renders with the link in html and text, and plain text has no HTML", async () => {
		const email = await renderWelcome({ url: URL_SAMPLE, name: "Sam" });
		expect(email.subject).toBe("Welcome to mmtech");
		expect(email.html).toContain(URL_SAMPLE);
		expect(email.text).toContain(URL_SAMPLE);
		expect(email.text).not.toMatch(TAG);
		expect(email.text).toContain("Hi Sam,");
	});

	test("rejects a link that is not a URL", async () => {
		await expect(renderWelcome({ url: "not a link" })).rejects.toThrow();
	});
});

describe("reset password", () => {
	test("includes the link and the expiry; plain text has no HTML", async () => {
		const email = await renderResetPassword({ url: URL_SAMPLE });
		expect(email.html).toContain(URL_SAMPLE);
		expect(email.text).toContain(URL_SAMPLE);
		expect(email.text).toContain("expires in 1 hour");
		expect(email.text).not.toMatch(TAG);
	});

	test("uses a custom expiry when given", async () => {
		const email = await renderResetPassword({
			url: URL_SAMPLE,
			expiresIn: "15 minutes",
		});
		expect(email.text).toContain("expires in 15 minutes");
	});
});

describe("sign-up invite (AMB-39)", () => {
	test("includes the confirm link; names the inviter when given", async () => {
		const email = await renderSignUpInvite({
			url: URL_SAMPLE,
			inviterName: "Alex",
		});
		expect(email.subject).toBe("You're invited to mmtech");
		expect(email.html).toContain(URL_SAMPLE);
		expect(email.text).toContain(URL_SAMPLE);
		expect(email.text).toContain("Alex invited you");
		expect(email.text).not.toMatch(TAG);
	});

	test("works without an inviter name", async () => {
		const email = await renderSignUpInvite({ url: URL_SAMPLE });
		expect(email.text).toContain("You're invited");
	});
});

describe("login code (AMB-40)", () => {
	test("includes the 6-digit code in html and text; plain text has no HTML", async () => {
		const email = await renderLoginCode({ code: "482193" });
		expect(email.html).toContain("482193");
		expect(email.text).toContain("482193");
		expect(email.text).toContain("expires in 10 minutes");
		expect(email.text).not.toMatch(TAG);
	});

	test.each(["12345", "1234567", "12a456", ""])(
		"rejects the code %j, which is not exactly 6 digits",
		async (code) => {
			await expect(renderLoginCode({ code })).rejects.toThrow();
		},
	);
});

describe("login link", () => {
	test("includes the sign-in link and expiry; plain text has no HTML", async () => {
		const email = await renderLoginLink({ url: URL_SAMPLE });
		expect(email.html).toContain(URL_SAMPLE);
		expect(email.text).toContain(URL_SAMPLE);
		expect(email.text).toContain("expires in 10 minutes");
		expect(email.text).not.toMatch(TAG);
	});
});

describe("branding and content rules", () => {
	const renders = [
		() => renderWelcome({ url: URL_SAMPLE }),
		() => renderResetPassword({ url: URL_SAMPLE }),
		() => renderSignUpInvite({ url: URL_SAMPLE }),
		() => renderLoginCode({ code: "000000" }),
		() => renderLoginLink({ url: URL_SAMPLE }),
	];

	test("no Fasto names, URLs or logos; no images", async () => {
		for (const render of renders) {
			const email = await render();
			for (const text of [email.html, email.text, email.subject]) {
				expect(text.toLowerCase()).not.toContain("fasto");
				expect(text).not.toMatch(/<img\b/i);
			}
		}
	});

	test("appName is a prop, so the brand is not hardcoded", async () => {
		const email = await renderLoginCode({ code: "123456", appName: "Acme" });
		expect(email.subject).toBe("Your Acme sign-in code");
		expect(email.text).toContain("sign in to Acme");
	});
});
