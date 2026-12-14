import { Pool } from "pg";

import "dotenv/config";

async function main() {
  const connectionString = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is required to prepare the CRM schema.");
  }
  const databaseSchema = process.env.NEXTCRM_DB_SCHEMA || "de_jong_interieur";
  if (!/^[a-z][a-z0-9_]*$/.test(databaseSchema)) {
    throw new Error("NEXTCRM_DB_SCHEMA must be a lowercase PostgreSQL schema name.");
  }

  const pool = new Pool({
    connectionString,
    max: 1,
    connectionTimeoutMillis: 10_000,
  });

  try {
    await pool.query(`CREATE SCHEMA IF NOT EXISTS "${databaseSchema}"`);
    console.log(`Neon schema "${databaseSchema}" is ready.`);
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
