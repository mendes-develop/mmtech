import type { OpenAPIHono, RouteConfig, RouteHandler } from "@hono/zod-openapi";
import type { ENV_TYPES } from "@repo/zod-types";
import { DBConnection, type DBConnectionFunc } from "../drizzle/drizzle-client";
import type { PaymentsDTO } from "../drizzle/payments/payments.dto";
import type { TasksDTO } from "../drizzle/tasks/tasks.dto";
import type { VideoDTO } from "../drizzle/videos/videos.dto";

type Variables = {
	authId: string;
	clientId: string;
	businessId?: string;
	db: DBConnectionFunc;
	dto: {
		Videos: VideoDTO;
		Tasks: TasksDTO;
		Payments: PaymentsDTO;
	};
};
export type AppOpenAPI = {
	Variables: Variables;
	Bindings: ENV_TYPES;
};

export type AppRouteHandler<T extends RouteConfig> = RouteHandler<
	T,
	{ Variables: Variables; Bindings: ENV_TYPES }
>;
