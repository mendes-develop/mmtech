// Copies the table structure (not rows) of a source database into an empty
// target database. Used by CI to test migrations against a copy of production.
//
// If BASELINE_MIGRATION is set (a journal tag such as 0001_red_jazinda), the
// target's migration table is seeded with that migration as already applied.
// Drizzle then applies only migrations newer than the baseline. Only the
// journal timestamp is written to the target; no rows are read from the source.
//
// The source is only read: this script runs SELECT on sqlite_master and never
// writes to it. Env: SOURCE_URL, SOURCE_TOKEN, TARGET_URL, BASELINE_MIGRATION (optional).
import { readFileSync } from "node:fs";
import { createClient } from "@libsql/client";

const { SOURCE_URL, SOURCE_TOKEN, TARGET_URL, BASELINE_MIGRATION } =
	process.env;
if (!SOURCE_URL || !TARGET_URL) {
	console.error("SOURCE_URL and TARGET_URL are required");
	process.exit(1);
}

const source = createClient({ url: SOURCE_URL, authToken: SOURCE_TOKEN });
const target = createClient({ url: TARGET_URL });

// Tables first, then indexes, triggers and views that depend on them.
const { rows } = await source.execute(`
	SELECT type, name, sql FROM sqlite_master
	WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%'
	ORDER BY CASE type WHEN 'table' THEN 0 ELSE 1 END, name
`);

if (BASELINE_MIGRATION && rows.length === 0) {
	console.error("source has no schema objects; cannot apply a baseline");
	process.exit(1);
}

for (const row of rows) {
	await target.execute(String(row.sql));
}

console.log(`copied ${rows.length} schema objects (structure only, no rows)`);

if (BASELINE_MIGRATION) {
	const journalPath = new URL(
		"../../packages/server/migrations/meta/_journal.json",
		import.meta.url,
	);
	const journal = JSON.parse(readFileSync(journalPath, "utf8"));
	const entry = journal.entries.find((e) => e.tag === BASELINE_MIGRATION);
	if (!entry) {
		console.error(
			`BASELINE_MIGRATION ${BASELINE_MIGRATION} is not in the migration journal`,
		);
		process.exit(1);
	}

	// Same table drizzle creates. Migrations with a journal timestamp at or
	// below created_at are skipped; newer ones run.
	await target.execute(`
		CREATE TABLE IF NOT EXISTS "__drizzle_migrations" (
			id SERIAL PRIMARY KEY,
			hash text NOT NULL,
			created_at numeric
		)
	`);
	await target.execute({
		sql: `INSERT INTO "__drizzle_migrations" (hash, created_at) VALUES (?, ?)`,
		args: [BASELINE_MIGRATION, entry.when],
	});
	console.log(
		`baseline ${BASELINE_MIGRATION} recorded in the copy; only newer migrations will run`,
	);
}
