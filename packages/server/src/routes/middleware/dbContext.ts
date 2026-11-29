import { env } from "hono/adapter";
import { createMiddleware } from "hono/factory";
import { DBConnection, dbConnection } from "../../drizzle/drizzle-client";
import { PaymentsDTO } from "../../drizzle/payments/payments.dto";
import { TasksDTO } from "../../drizzle/tasks/tasks.dto";
import { VideoDTO } from "../../drizzle/videos/videos.dto";

export const dbContext = createMiddleware(async (c, next) => {
	const { TURSO_AUTH_TOKEN, TURSO_CONNECTION_URL } = env(c);

	// the function here will receive the env variables as an object
	// and will return all of the DTOs that are needed for the app
	const db = dbConnection(TURSO_CONNECTION_URL, TURSO_AUTH_TOKEN);

	c.set("db", db);
	c.set("dto", {
		Videos: VideoDTO(db),
		Tasks: TasksDTO(db),
		Payments: PaymentsDTO(db),
	});

	await next();
});
