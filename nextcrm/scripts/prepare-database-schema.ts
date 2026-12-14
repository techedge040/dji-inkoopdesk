import { Pool } from "pg";

import "dotenv/config";

async function main() {
  const connectionString = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is required to prepare the CRM schema.");
  }

  const pool = new Pool({
    connectionString,
    max: 1,
    connectionTimeoutMillis: 10_000,
  });

  try {
    await pool.query('CREATE SCHEMA IF NOT EXISTS "de_jong_interieur"');
    console.log('Neon schema "de_jong_interieur" is ready.');
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
