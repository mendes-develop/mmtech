# @repo/payments

Stripe payments for MM Tech, ported from the Fasto payments flow (`Fasto-App/fasto-turborepo`, `apps/server/src/stripe`).

Two countries, two Stripe accounts: US (USD) and Brazil (BRL). Funds go to a connected account, minus a platform fee.

No database here. The app saves payment state. The package only talks to Stripe and reports what happened.

## Environment

| Variable | Used for |
|---|---|
| `STRIPE_SECRET_KEY_US` | Platform secret key, US account |
| `STRIPE_SECRET_KEY_BR` | Platform secret key, Brazil account |
| `STRIPE_WEBHOOK_SECRET_US` | Webhook signing secret, US |
| `STRIPE_WEBHOOK_SECRET_BR` | Webhook signing secret, Brazil |

Keep these in the app's secret store (for example Coolify env vars). Never commit them.

## Sample

```ts
import { createPayments, paymentsConfigFromEnv, handlePaymentEvent } from "@repo/payments";

const payments = createPayments(paymentsConfigFromEnv());

// 1. Create a payment when a customer pays a checkout.
const intent = await payments.createPaymentIntent({
  country: "US",
  amountCents: 2000,          // $20.00
  serviceFeeCents: 100,       // $1.00 platform fee
  stripeAccountId: "acct_123", // the business's connected account
  businessId: "biz_1",
  checkoutId: "chk_1",
  paymentId: "pay_1",
  description: "Table 4",
});
// Return intent.client_secret to the front end.

// 2. Handle the webhook. Pass the RAW request body, not parsed JSON.
export async function webhook(rawBody: string, signature: string) {
  const event = await payments.constructWebhookEvent(rawBody, signature, "US");
  return handlePaymentEvent(event, {
    onPaymentSucceeded: async ({ eventId, metadata, amountCents }) => {
      // Idempotent: skip if eventId was already processed, then mark payment_id as paid.
    },
  });
}
```

## Rules

- Amounts are integer cents. Validated with Zod.
- The fee cannot be more than the amount. The account id must start with `acct_`.
- Webhooks are verified against the raw body. Stripe can resend events, so the handler must be idempotent.
- Tests run offline (`bun test`). They use a fake Stripe client and real signature checks.

## Changes from Fasto

- Mongoose and GraphQL removed. The package returns data; the app stores it.
- Metadata keys are fixed: `business_id`, `checkout_id`, `payment_id`.
- Stray `test` metadata key dropped.
- Env var names renamed for clarity (`_US`, `_BR`).
- Webhook verification is async so it runs on Node, Bun, and edge runtimes.
