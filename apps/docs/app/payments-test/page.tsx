"use client";

import { Alert, AlertDescription } from "@repo/ui/components/ui/alert";
import { Button } from "@repo/ui/components/ui/button";
import { Card, CardContent } from "@repo/ui/components/ui/card";
import { FormElement } from "@repo/ui/components/ui/form-element";
import { Input } from "@repo/ui/components/ui/input";
import { HStack, PageContainer } from "@repo/ui/components/ui/layout";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@repo/ui/components/ui/select";
import {
	Heading,
	List,
	ListItem,
	Text,
} from "@repo/ui/components/ui/typography";
import {
	Elements,
	ElementsConsumer,
	PaymentElement,
} from "@stripe/react-stripe-js";
import {
	type Stripe,
	type StripeElements,
	loadStripe,
} from "@stripe/stripe-js";
import { type FormEvent, useEffect, useMemo, useState } from "react";

// Test-mode publishable key only (pk_test_...). Never put a secret key here.
const stripePromise = loadStripe(
	process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY_US ?? "",
);
const TOKEN_KEY = "payments-test-token";

type Product = {
	id: string;
	name: string;
	amountCents: number;
	serviceFeeCents: number;
	currency: string;
	interval: "month" | null;
};
type Subscription = {
	id: string;
	status: string;
	customerEmail: string;
	cancelAtPeriodEnd: boolean;
};
type Intent = {
	clientSecret: string | null;
	paymentId?: string;
	subscriptionId?: string;
};

async function api<T>(
	path: string,
	init: RequestInit = {},
	token?: string,
): Promise<T> {
	const res = await fetch(`/api${path}`, {
		...init,
		headers: {
			"content-type": "application/json",
			...(token ? { authorization: `Bearer ${token}` } : {}),
			...init.headers,
		},
	});
	const body = await res.json().catch(() => ({}));
	if (!res.ok)
		throw new Error(
			body?.error?.message ??
				(typeof body?.error === "string" ? body.error : null) ??
				`Request failed (${res.status})`,
		);
	return body.data as T;
}

function money(cents: number, currency: string) {
	return new Intl.NumberFormat("en-US", {
		style: "currency",
		currency: currency.toUpperCase(),
	}).format(cents / 100);
}

export default function PaymentsTestPage() {
	const [token, setToken] = useState<string | null>(null);
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [products, setProducts] = useState<Product[]>([]);
	const [subs, setSubs] = useState<Subscription[]>([]);
	const [intent, setIntent] = useState<Intent | null>(null);
	const [buyerEmail, setBuyerEmail] = useState("");
	const [message, setMessage] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [paying, setPaying] = useState(false);
	const [payError, setPayError] = useState<string | null>(null);
	const [form, setForm] = useState({
		name: "",
		amount: "",
		fee: "0",
		interval: "one-time",
	});

	useEffect(() => {
		setToken(sessionStorage.getItem(TOKEN_KEY));
	}, []);

	const clientOptions = useMemo(
		() => (intent?.clientSecret ? { clientSecret: intent.clientSecret } : null),
		[intent],
	);

	async function run(action: () => Promise<void>) {
		setError(null);
		setMessage(null);
		setPayError(null);
		try {
			await action();
		} catch (e) {
			setError(e instanceof Error ? e.message : "Something went wrong");
		}
	}

	async function refresh(t = token) {
		if (!t) return;
		const [p, s] = await Promise.all([
			api<Product[]>("/payments/products", {}, t),
			api<Subscription[]>("/payments/subscriptions", {}, t),
		]);
		setProducts(p);
		setSubs(s);
	}

	async function confirmPayment(
		e: FormEvent,
		stripe: Stripe | null,
		elements: StripeElements | null,
	) {
		e.preventDefault();
		if (!stripe || !elements) return;
		setPaying(true);
		setPayError(null);
		const { error: err, paymentIntent } = await stripe.confirmPayment({
			elements,
			redirect: "if_required",
		});
		setPaying(false);
		if (err) return setPayError(err.message ?? "Payment failed");
		setMessage(
			`Payment ${paymentIntent?.status ?? "submitted"}. Test card 4242 4242 4242 4242 works in test mode.`,
		);
		setIntent(null);
		refresh();
	}

	return (
		<PageContainer className="max-w-3xl space-y-8">
			<Heading level={1} className="text-2xl font-semibold">
				Payments test (Stripe test mode)
			</Heading>
			<Text variant="muted">
				Log in as a business, add products, then pay as a customer. Use test
				card 4242 4242 4242 4242, any future date, any CVC.
			</Text>

			{error && (
				<Alert variant="destructive">
					<AlertDescription>{error}</AlertDescription>
				</Alert>
			)}
			{message && (
				<Alert>
					<AlertDescription>{message}</AlertDescription>
				</Alert>
			)}

			<Card>
				<CardContent className="space-y-3 p-4">
					<Heading level={2} className="text-base font-medium">
						1. Business login
					</Heading>
					{token ? (
						<HStack gap={3}>
							<Text variant="small">Logged in.</Text>
							<Button
								type="button"
								variant="outline"
								size="sm"
								onClick={() => run(() => refresh())}
							>
								Load products and subscriptions
							</Button>
							<Button
								type="button"
								variant="outline"
								size="sm"
								onClick={() => {
									sessionStorage.removeItem(TOKEN_KEY);
									setToken(null);
								}}
							>
								Log out
							</Button>
						</HStack>
					) : (
						<FormElement
							className="flex flex-wrap gap-2"
							onSubmit={(e) => {
								e.preventDefault();
								run(async () => {
									const res = await fetch("/api/auth/login", {
										method: "POST",
										headers: { "content-type": "application/json" },
										body: JSON.stringify({ email, password }),
									});
									const body = await res.json();
									if (!res.ok || !body?.data?.token)
										throw new Error(body?.error?.message ?? "Login failed");
									sessionStorage.setItem(TOKEN_KEY, body.data.token);
									setToken(body.data.token);
								});
							}}
						>
							<Input
								className="w-48"
								placeholder="email"
								value={email}
								onChange={(e) => setEmail(e.target.value)}
							/>
							<Input
								className="w-48"
								type="password"
								placeholder="password"
								value={password}
								onChange={(e) => setPassword(e.target.value)}
							/>
							<Button type="submit">Log in</Button>
						</FormElement>
					)}
				</CardContent>
			</Card>

			<Card>
				<CardContent className="space-y-3 p-4">
					<Heading level={2} className="text-base font-medium">
						2. Add a product
					</Heading>
					<FormElement
						className="grid grid-cols-2 gap-2"
						onSubmit={(e) => {
							e.preventDefault();
							run(async () => {
								await api(
									"/payments/products",
									{
										method: "POST",
										body: JSON.stringify({
											name: form.name,
											amountCents: Math.round(Number(form.amount) * 100),
											serviceFeeCents: Math.round(Number(form.fee || 0) * 100),
											...(form.interval === "month"
												? { interval: "month" }
												: {}),
										}),
									},
									token ?? undefined,
								);
								setMessage("Product created.");
								setForm({
									name: "",
									amount: "",
									fee: "0",
									interval: "one-time",
								});
								await refresh();
							});
						}}
					>
						<Input
							placeholder="name"
							value={form.name}
							onChange={(e) => setForm({ ...form, name: e.target.value })}
							required
						/>
						<Input
							placeholder="amount (e.g. 20.00)"
							value={form.amount}
							onChange={(e) => setForm({ ...form, amount: e.target.value })}
							required
						/>
						<Input
							placeholder="platform fee (e.g. 1.00)"
							value={form.fee}
							onChange={(e) => setForm({ ...form, fee: e.target.value })}
						/>
						<Select
							value={form.interval}
							onValueChange={(value) => setForm({ ...form, interval: value })}
						>
							<SelectTrigger aria-label="Billing interval">
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="one-time">one-time</SelectItem>
								<SelectItem value="month">monthly subscription</SelectItem>
							</SelectContent>
						</Select>
						<Button type="submit" disabled={!token} className="col-span-2">
							Create product
						</Button>
					</FormElement>
				</CardContent>
			</Card>

			<Card>
				<CardContent className="space-y-3 p-4">
					<Heading level={2} className="text-base font-medium">
						3. Products (customer side)
					</Heading>
					{products.length === 0 && (
						<Text variant="muted">
							No products yet. Load them after logging in.
						</Text>
					)}
					<List className="my-0 ml-0 list-none space-y-2">
						{products.map((p) => (
							<ListItem key={p.id}>
								<Card className="flex items-center justify-between p-3">
									<Text>
										{p.name} — {money(p.amountCents, p.currency)}
										{p.interval ? " / month" : ""}
									</Text>
									{p.interval ? (
										<HStack gap={2}>
											<Input
												className="w-48"
												placeholder="buyer email"
												value={buyerEmail}
												onChange={(e) => setBuyerEmail(e.target.value)}
											/>
											<Button
												type="button"
												variant="outline"
												size="sm"
												onClick={() =>
													run(async () => {
														const data = await api<Intent>(
															`/payments/subscriptions/${p.id}`,
															{
																method: "POST",
																body: JSON.stringify({ email: buyerEmail }),
															},
														);
														setIntent(data);
													})
												}
											>
												Subscribe
											</Button>
										</HStack>
									) : (
										<Button
											type="button"
											variant="outline"
											size="sm"
											onClick={() =>
												run(async () => {
													const data = await api<Intent>(
														`/payments/checkout/${p.id}`,
														{ method: "POST" },
													);
													setIntent(data);
												})
											}
										>
											Buy
										</Button>
									)}
								</Card>
							</ListItem>
						))}
					</List>
					{clientOptions && (
						<Elements stripe={stripePromise} options={clientOptions}>
							<ElementsConsumer>
								{({ stripe, elements }) => (
									<Card>
										<CardContent className="p-4">
											<FormElement
												onSubmit={(e) => confirmPayment(e, stripe, elements)}
												className="space-y-3"
											>
												<PaymentElement />
												<Button type="submit" disabled={!stripe || paying}>
													{paying ? "Processing..." : "Pay"}
												</Button>
												{payError && (
													<Alert variant="destructive">
														<AlertDescription>{payError}</AlertDescription>
													</Alert>
												)}
											</FormElement>
										</CardContent>
									</Card>
								)}
							</ElementsConsumer>
						</Elements>
					)}
				</CardContent>
			</Card>

			<Card>
				<CardContent className="space-y-3 p-4">
					<Heading level={2} className="text-base font-medium">
						4. Subscriptions
					</Heading>
					{subs.length === 0 && (
						<Text variant="muted">No subscriptions yet.</Text>
					)}
					<List className="my-0 ml-0 list-none space-y-2">
						{subs.map((s) => (
							<ListItem key={s.id}>
								<Card className="flex items-center justify-between p-3">
									<Text>
										{s.customerEmail} — {s.status}
										{s.cancelAtPeriodEnd ? " (cancels at period end)" : ""}
									</Text>
									{!s.cancelAtPeriodEnd && (
										<Button
											type="button"
											variant="outline"
											size="sm"
											onClick={() =>
												run(async () => {
													await api(
														`/payments/subscriptions/${s.id}/cancel`,
														{ method: "POST" },
														token ?? undefined,
													);
													setMessage(
														"Subscription set to cancel at period end.",
													);
													await refresh();
												})
											}
										>
											Cancel
										</Button>
									)}
								</Card>
							</ListItem>
						))}
					</List>
				</CardContent>
			</Card>
		</PageContainer>
	);
}
