import "dotenv/config";
import { execFileSync } from "node:child_process";
import { Pool } from "pg";

const schema = process.env.NEXTCRM_DB_SCHEMA || "de_jong_interieur";
if (schema === "de_jong_interieur") process.exit(0);
if (!/^[a-z][a-z0-9_]*$/.test(schema)) {
  throw new Error("NEXTCRM_DB_SCHEMA must be a lowercase PostgreSQL schema name.");
}

const connectionString = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!connectionString) throw new Error("A Neon database URL is required.");

const failedMigration = "20260320000000_add_pgvector_embeddings";
const pool = new Pool({ connectionString, max: 1, connectionTimeoutMillis: 10_000 });
let shouldResolve = false;
try {
  const table = await pool.query(
    "SELECT 1 FROM information_schema.tables WHERE table_schema = $1 AND table_name = '_prisma_migrations'",
    [schema],
  );
  if (table.rowCount > 0) {
    const failed = await pool.query(
      `SELECT 1 FROM "${schema}"."_prisma_migrations"
       WHERE migration_name = $1 AND finished_at IS NULL AND rolled_back_at IS NULL
       LIMIT 1`,
      [failedMigration],
    );
    shouldResolve = failed.rowCount > 0;
  }
} finally {
  await pool.end();
}

if (!shouldResolve) process.exit(0);

console.log(`Rolling back the incomplete pgvector migration in preview schema "${schema}".`);
execFileSync(
  "pnpm",
  ["exec", "prisma", "migrate", "resolve", "--rolled-back", failedMigration],
  { stdio: "inherit" },
);
