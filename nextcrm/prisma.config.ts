import "dotenv/config";
import { defineConfig, env } from "prisma/config";

const databaseUrl = new URL(process.env.DATABASE_URL_UNPOOLED || env("DATABASE_URL"));
databaseUrl.searchParams.set("schema", "de_jong_interieur");
databaseUrl.searchParams.set("options", "-c search_path=de_jong_interieur,public");

export default defineConfig({
  datasource: {
    url: databaseUrl.toString(),
  },
  migrations: {
    seed: "npx tsx prisma/seeds/seed.ts",
  },
});
