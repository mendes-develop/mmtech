// Records the production migration baseline so drizzle skips migrations up to
// and including BASELINE_MIGRATION, and runs only the newer ones.
//
// It writes ONE row to __drizzle_migrations, the same row drizzle would write
// for the baseline migration. It creates no tables and changes no data.
//
// It does nothing if the migration table already has rows (already tracked),
// and it refuses to run unless every table created by the baseline migrations
// already exists. Run it before `drizzle-kit migrate`.
//
// Env: TURSO_CONNECTION_URL, TURSO_AUTH_TOKEN, BASELINE_MIGRATION (journal tag).
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createClient } from "@libsql/client";

const { TURSO_CONNECTION_URL, TURSO_AUTH_TOKEN, BASELINE_MIGRATION } =
	process.env;
if (!TURSO_CONNECTION_URL || !BASELINE_MIGRATION) {
	console.error("TURSO_CONNECTION_URL and BASELINE_MIGRATION are required");
	process.exit(1);
}

const migrationsDir = new URL(
	"../../packages/server/migrations/",
	import.meta.url,
);
const journal = JSON.parse(
	readFileSync(new URL("meta/_journal.json", migrationsDir), "utf8"),
);
const baseline = journal.entries.find((e) => e.tag === BASELINE_MIGRATION);
if (!baseline) {
	console.error(`${BASELINE_MIGRATION} is not in the migration journal`);
	process.exit(1);
}
const covered = journal.entries.filter((e) => e.idx <= baseline.idx);

const db = createClient({
	url: TURSO_CONNECTION_URL,
	authToken: TURSO_AUTH_TOKEN,
});

// Same table drizzle creates for its tracking, so drizzle reads it normally.
await db.execute(`
	CREATE TABLE IF NOT EXISTS "__drizzle_migrations" (
		id SERIAL PRIMARY KEY,
		hash text NOT NULL,
		created_at numeric
	)
`);

const { rows: tracked } = await db.execute(
	`SELECT COUNT(*) AS n FROM "__drizzle_migrations"`,
);
if (Number(tracked[0].n) > 0) {
	console.log("migration table already has rows; baseline not needed. Nothing done.");
	process.exit(0);
}

// Every table the covered migrations create must already exist.
const { rows: existingRows } = await db.execute(
	`SELECT name FROM sqlite_master WHERE type = 'table'`,
);
const existing = new Set(existingRows.map((r) => String(r.name)));
const missing = [];
let sqlText = "";
for (const entry of covered) {
	const sql = readFileSync(new URL(`${entry.tag}.sql`, migrationsDir), "utf8");
	sqlText = sql; // the last covered file is the baseline itself
	for (const match of sql.matchAll(/CREATE TABLE\s+`([^`]+)`/g)) {
		if (!existing.has(match[1])) missing.push(match[1]);
	}
}
if (missing.length > 0) {
	console.error(
		`refusing to seed: tables from the baseline are missing: ${missing.join(", ")}`,
	);
	process.exit(1);
}

// drizzle hashes the migration file's text with SHA-256.
const hash = createHash("sha256").update(sqlText).digest("hex");
await db.execute({
	sql: `INSERT INTO "__drizzle_migrations" ("hash", "created_at") VALUES (?, ?)`,
	args: [hash, baseline.when],
});
console.log(
	`baseline ${BASELINE_MIGRATION} recorded (${covered.length} migrations covered). Only newer migrations will run.`,
);
