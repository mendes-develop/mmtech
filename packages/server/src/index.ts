import { app, base_api_path } from "./base/base-app";
import { withOpenApi } from "./base/withOpenApi";
import { authRouter } from "./routes/auth";
import { businessRouter } from "./routes/business";
import { calendarRouter } from "./routes/calendar";
import { templateRouter } from "./routes/landing-page";
import {
	paymentsHttp,
	paymentsRouter,
	stripeWebhookRouter,
} from "./routes/payments";
import { personalRouter } from "./routes/personal";
import { plansRouter } from "./routes/plans";
import { videosRouter } from "./routes/videos";

const route = app
	.basePath(base_api_path) // in order to work with Next.js API routes
	.get("/", (c) => c.text("Your API is working!"))
	.route("/", authRouter)
	.route("/", businessRouter)
	.route("/", calendarRouter)
	.route("/", personalRouter)
	.route("/", videosRouter)
	.route("/", plansRouter)
	.route("/", templateRouter)
	.route("/", paymentsRouter)
	.route("/", stripeWebhookRouter)
	.route("/", paymentsHttp);

withOpenApi(app);

export default app;

export type AppType = typeof route;
