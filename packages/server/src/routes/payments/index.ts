import { app } from "../../base/base-app";
import {
	createPaymentIntentHandler,
	createPaymentIntentSpec,
} from "./create-payment-intent";

const paymentsRouter = app.openapi(
	createPaymentIntentSpec,
	createPaymentIntentHandler,
);

export { paymentsRouter };
export { stripeWebhookRouter } from "./stripe-webhook";
export { paymentsHttp } from "./http";
