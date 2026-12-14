import "dotenv/config";
import { defineConfig, env } from "prisma/config";

const databaseSchema = process.env.NEXTCRM_DB_SCHEMA || "de_jong_interieur";
if (!/^[a-z][a-z0-9_]*$/.test(databaseSchema)) {
  throw new Error("NEXTCRM_DB_SCHEMA must be a lowercase PostgreSQL schema name.");
}

const databaseUrl = new URL(process.env.DATABASE_URL_UNPOOLED || env("DATABASE_URL"));
databaseUrl.searchParams.set("schema", databaseSchema);
// pgvector is installed once by the production schema and shared by isolated
// preview schemas. Keep each app schema first so preview tables stay separate.
databaseUrl.searchParams.set(
  "options",
  `-c search_path=${databaseSchema},de_jong_interieur,public`,
);

export default defineConfig({
  datasource: {
    url: databaseUrl.toString(),
  },
  migrations: {
    seed: "npx tsx prisma/seeds/seed.ts",
  },
});
