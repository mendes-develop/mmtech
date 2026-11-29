// Copies the table structure (not rows) of a source database into an empty
// target database. Used by CI to test migrations against a copy of production.
//
// The source is only read: this script runs SELECT on sqlite_master and never
// writes to it. Env: SOURCE_URL, SOURCE_TOKEN, TARGET_URL.
import { createClient } from "@libsql/client";

const { SOURCE_URL, SOURCE_TOKEN, TARGET_URL } = process.env;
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

for (const row of rows) {
	await target.execute(String(row.sql));
}

console.log(`copied ${rows.length} schema objects (structure only, no rows)`);
