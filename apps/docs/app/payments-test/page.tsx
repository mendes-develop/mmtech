"use client";

import { Alert, AlertDescription } from "@repo/ui/components/ui/alert";
import { Button } from "@repo/ui/components/ui/button";
import { Card, CardContent } from "@repo/ui/components/ui/card";
import { Input } from "@repo/ui/components/ui/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@repo/ui/components/ui/select";
import {
	Elements,
	PaymentElement,
	useElements,
	useStripe,
} from "@stripe/react-stripe-js";
import { loadStripe } from "@stripe/stripe-js";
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
	if (res.status === 401)
		throw new Error(
			"Your login has expired or is invalid. Log out and log in again.",
		);
	if (!res.ok)
		throw new Error(
			body?.error?.message ?? body?.error ?? `Request failed (${res.status})`,
		);
	return body.data as T;
}

function money(cents: number, currency: string) {
	return new Intl.NumberFormat("en-US", {
		style: "currency",
		currency: currency.toUpperCase(),
	}).format(cents / 100);
}

function PayForm({ onDone }: { onDone: (message: string) => void }) {
	const stripe = useStripe();
	const elements = useElements();
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	async function submit(e: FormEvent) {
		e.preventDefault();
		if (!stripe || !elements) return;
		setBusy(true);
		setError(null);
		const { error: err, paymentIntent } = await stripe.confirmPayment({
			elements,
			redirect: "if_required",
		});
		setBusy(false);
		if (err) return setError(err.message ?? "Payment failed");
		onDone(
			`Payment ${paymentIntent?.status ?? "submitted"}. Test card 4242 4242 4242 4242 works in test mode.`,
		);
	}

	return (
		<Card>
			<CardContent className="p-4">
				<form onSubmit={submit} className="space-y-3">
					<PaymentElement />
					<Button type="submit" disabled={!stripe || busy}>
						{busy ? "Processing..." : "Pay"}
					</Button>
					{error && (
						<Alert variant="destructive">
							<AlertDescription>{error}</AlertDescription>
						</Alert>
					)}
				</form>
			</CardContent>
		</Card>
	);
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

	return (
		<main className="mx-auto max-w-3xl space-y-8 p-6">
			<h1 className="text-2xl font-semibold">
				Payments test (Stripe test mode)
			</h1>
			<p className="text-sm text-muted-foreground">
				Log in as a business, add products, then pay as a customer. Use test
				card 4242 4242 4242 4242, any future date, any CVC.
			</p>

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

			<section className="space-y-3">
				<h2 className="font-medium">1. Business login</h2>
				{token ? (
					<div className="flex items-center gap-3">
						<span className="text-sm">Logged in.</span>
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
					</div>
				) : (
					<form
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
									throw new Error(body?.error ?? "Login failed");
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
					</form>
				)}
			</section>

			<section className="space-y-3">
				<h2 className="font-medium">2. Add a product</h2>
				<form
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
										...(form.interval === "month" ? { interval: "month" } : {}),
									}),
								},
								token ?? undefined,
							);
							setMessage("Product created.");
							setForm({ name: "", amount: "", fee: "0", interval: "one-time" });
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
				</form>
			</section>

			<section className="space-y-3">
				<h2 className="font-medium">3. Products (customer side)</h2>
				{products.length === 0 && (
					<p className="text-sm text-muted-foreground">
						No products yet. Load them after logging in.
					</p>
				)}
				<ul className="space-y-2">
					{products.map((p) => (
						<li key={p.id}>
							<Card className="flex items-center justify-between p-3">
								<span>
									{p.name} — {money(p.amountCents, p.currency)}
									{p.interval ? " / month" : ""}
								</span>
								{p.interval ? (
									<span className="flex items-center gap-2">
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
									</span>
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
						</li>
					))}
				</ul>
				{clientOptions && (
					<Elements stripe={stripePromise} options={clientOptions}>
						<PayForm
							onDone={(m) => {
								setMessage(m);
								setIntent(null);
								refresh();
							}}
						/>
					</Elements>
				)}
			</section>

			<section className="space-y-3">
				<h2 className="font-medium">4. Subscriptions</h2>
				{subs.length === 0 && (
					<p className="text-sm text-muted-foreground">No subscriptions yet.</p>
				)}
				<ul className="space-y-2">
					{subs.map((s) => (
						<li key={s.id}>
							<Card className="flex items-center justify-between p-3">
								<span>
									{s.customerEmail} — {s.status}
									{s.cancelAtPeriodEnd ? " (cancels at period end)" : ""}
								</span>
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
												setMessage("Subscription set to cancel at period end.");
												await refresh();
											})
										}
									>
										Cancel
									</Button>
								)}
							</Card>
						</li>
					))}
				</ul>
			</section>
		</main>
	);
}
