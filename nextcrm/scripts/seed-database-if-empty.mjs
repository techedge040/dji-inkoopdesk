import "dotenv/config";
import { execFileSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is required to seed the CRM.");

const pool = new Pool({ connectionString, max: 1, connectionTimeoutMillis: 10_000 });
const prisma = new PrismaClient({
  adapter: new PrismaPg(pool, { schema: "de_jong_interieur" }),
});

try {
  const userCount = await prisma.users.count();
  if (userCount === 0) {
    console.log("No CRM users found; loading the standard reference data.");
    execFileSync("pnpm", ["exec", "prisma", "db", "seed"], {
      stdio: "inherit",
      env: { ...process.env, SEED_DEMO_DATA: "0" },
    });
  } else {
    console.log("CRM already has users; skipping first-run seed.");
  }
} finally {
  await prisma.$disconnect();
  await pool.end();
}
