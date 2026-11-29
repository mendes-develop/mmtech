import { afterAll, describe, expect, test } from "@jest/globals";
import { eq } from "drizzle-orm";
import { DBConnection } from "./drizzle-client";
import { authTable, refreshTokensTable } from "./schema";

// Uses the test database that `yarn test` syncs from schema.ts before jest runs.
const dbConnection = new DBConnection(
	process.env.TURSO_CONNECTION_URL,
	process.env.TURSO_AUTH_TOKEN,
);
const db = dbConnection.db;

const authId = "AU_AMB43_REFRESH_TEST";
const createdTokenIds: string[] = [];

afterAll(async () => {
	for (const id of createdTokenIds) {
		await db.delete(refreshTokensTable).where(eq(refreshTokensTable.id, id));
	}
	await db.delete(authTable).where(eq(authTable.id, authId));
});

async function ensureAuthRow() {
	await db
		.insert(authTable)
		.values({
			id: authId,
			name: "Refresh Test",
			password: "not-used-here",
			email: `${authId.toLowerCase()}@example.com`,
		})
		.onConflictDoNothing();
}

describe("refresh_tokens table", () => {
	test("requires a token hash", async () => {
		await ensureAuthRow();

		await expect(
			db.insert(refreshTokensTable).values({
				authId,
				// Missing on purpose: the database must reject it, not just the types.
				tokenHash: undefined as unknown as string,
				expiresAt: new Date(Date.now() + 60_000),
			}),
		).rejects.toThrow(/NOT NULL/i);
	});

	test("revoked defaults to false when not given", async () => {
		await ensureAuthRow();

		const rows = await db
			.insert(refreshTokensTable)
			.values({
				authId,
				tokenHash: "hash-default-revoked",
				expiresAt: new Date(Date.now() + 60_000),
			})
			.returning();
		const row = rows[0];
		if (!row) throw new Error("insert returned no row");
		createdTokenIds.push(row.id);

		expect(row.revoked).toBe(false);
		expect(row.replacesId).toBeNull();
	});
});
