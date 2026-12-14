import "dotenv/config";
import { execFileSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is required to seed the CRM.");
const databaseSchema = process.env.NEXTCRM_DB_SCHEMA || "de_jong_interieur";
if (!/^[a-z][a-z0-9_]*$/.test(databaseSchema)) {
  throw new Error("NEXTCRM_DB_SCHEMA must be a lowercase PostgreSQL schema name.");
}

const pool = new Pool({ connectionString, max: 1, connectionTimeoutMillis: 10_000 });
const prisma = new PrismaClient({
  adapter: new PrismaPg(pool, { schema: databaseSchema }),
});

try {
  const userCount = await prisma.users.count();
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (userCount === 0) {
    console.log("No CRM users found; loading the standard reference data.");
    execFileSync("pnpm", ["exec", "prisma", "db", "seed"], {
      stdio: "inherit",
      env: {
        ...process.env,
        ...(adminEmail ? { TEST_USER_EMAIL: adminEmail } : {}),
        SEED_DEMO_DATA: "0",
      },
    });
  } else if (userCount === 1 && adminEmail) {
    const firstUser = await prisma.users.findFirst({
      select: { id: true, email: true, role: true, userStatus: true },
    });
    const existingAdmin = await prisma.users.findUnique({
      where: { email: adminEmail },
      select: { id: true },
    });

    // The upstream seed defaults to its public E2E email. On the first
    // Vercel run, adopt that lone bootstrap account into the configured owner
    // email so the actual CRM owner can receive the sign-in OTP.
    if (
      firstUser?.email === "test@nextcrm.app" &&
      firstUser.role === "admin" &&
      firstUser.userStatus === "ACTIVE" &&
      !existingAdmin
    ) {
      await prisma.users.update({
        where: { id: firstUser.id },
        data: {
          email: adminEmail,
          name: process.env.ADMIN_NAME?.trim() || "Beheerder",
        },
      });
      console.log("Configured owner email applied to the first CRM admin.");
    } else {
      console.log("CRM already has users; skipping first-run seed.");
    }
  } else {
    console.log("CRM already has users; skipping first-run seed.");
  }
} finally {
  await prisma.$disconnect();
  await pool.end();
}
