import "server-only";
import { PGlite } from "@electric-sql/pglite";
import { Pool } from "pg";
import { randomUUID, scryptSync, randomBytes, timingSafeEqual, createHash } from "node:crypto";
import { mkdir } from "node:fs/promises";
import type { Data, Settings, User } from "./model";
import { demoData } from "./demo";

type Result<T> = { rows: T[] };
type Query = <T>(sql: string, params?: unknown[]) => Promise<Result<T>>;
const isDemo = process.env.DEMO_MODE === "1" && !process.env.VERCEL && !process.env.DATABASE_URL;
export const demoMode = isDemo;

const schema = `
CREATE TABLE IF NOT EXISTS crm_records (
  category text NOT NULL, id text NOT NULL, body jsonb NOT NULL,
  PRIMARY KEY (category, id)
);
CREATE TABLE IF NOT EXISTS crm_users (
  id text PRIMARY KEY, name text NOT NULL, email text UNIQUE NOT NULL,
  password text, role text NOT NULL CHECK (role IN ('admin','member'))
);
CREATE TABLE IF NOT EXISTS crm_sessions (
  token text PRIMARY KEY, user_id text NOT NULL REFERENCES crm_users(id) ON DELETE CASCADE,
  expires timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS crm_resets (
  token text PRIMARY KEY, user_id text UNIQUE NOT NULL REFERENCES crm_users(id) ON DELETE CASCADE,
  expires timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS crm_audit (
  id text PRIMARY KEY, user_id text, user_name text, action text NOT NULL, entity text NOT NULL, entity_id text, detail text, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS crm_limits (
  key text PRIMARY KEY, hits integer NOT NULL, expires timestamptz NOT NULL
);
CREATE SEQUENCE IF NOT EXISTS crm_document_number START 25;
`;

export function hashPassword(value: string) {
  const salt = randomBytes(16).toString("hex");
  return salt + ":" + scryptSync(value, salt, 64).toString("hex");
}
export function verifyPassword(value: string, stored?: string | null) {
  const [salt, expected] = (stored || "0:x").split(":");
  const actual = scryptSync(value, salt, 64);
  return !!stored && timingSafeEqual(actual, Buffer.from(expected, "hex"));
}
export const token = () => randomBytes(32).toString("base64url");
export const digest = (value: string) => createHash("sha256").update(value).digest("hex");

const cache = globalThis as typeof globalThis & { crmDb?: Promise<Query> };

async function initialize(): Promise<Query> {
  const url = process.env.DATABASE_URL;
  let query: Query;
  if (url) {
    const pool = new Pool({ connectionString: url, max: 4, connectionTimeoutMillis: 10000 });
    const connection = await pool.connect();
    try {
      await connection.query("BEGIN");
      await connection.query("SELECT pg_advisory_xact_lock(58105272)");
      await connection.query(schema);
      await connection.query("COMMIT");
    } catch (error) {
      await connection.query("ROLLBACK");
      void pool.end();
      throw error;
    } finally { connection.release(); }
    query = async <T>(sql: string, params?: unknown[]) => ({ rows: (await pool.query(sql, params)).rows as T[] });
  } else {
    if (process.env.VERCEL || (!isDemo && process.env.NODE_ENV === "production")) throw new Error("DATABASE_URL ontbreekt.");
    await mkdir(".data", { recursive: true });
    const local = new PGlite(isDemo ? ".data/demo" : ".data/local");
    await local.exec(schema);
    query = <T>(sql: string, params?: unknown[]) => local.query<T>(sql, params);
  }
  await query("CREATE TABLE IF NOT EXISTS crm_audit (id text PRIMARY KEY,user_id text,user_name text,action text NOT NULL,entity text NOT NULL,entity_id text,detail text,created_at timestamptz NOT NULL DEFAULT now())");
  if (isDemo) {
    await query("INSERT INTO crm_users VALUES ('demo','Sophie de Vries','demo@inkoopdesk.example',$1,'admin') ON CONFLICT DO NOTHING", [hashPassword("demo-inkoopdesk-2026")]);
    const rows = Object.entries(demoData()).filter(([category]) => category !== "archived").flatMap(([category, records]) =>
      (Array.isArray(records) ? records : [{ ...records, id: "settings" }])
        .map(row => ({ category, id: (row as { id: string }).id, body: row })),
    );
    await query(`WITH seed AS (
      INSERT INTO crm_records VALUES ('meta','demo-seeded','{}') ON CONFLICT DO NOTHING RETURNING id
    ) INSERT INTO crm_records
      SELECT r.category,r.id,r.body FROM jsonb_to_recordset($1::jsonb) AS r(category text,id text,body jsonb)
      CROSS JOIN seed ON CONFLICT DO NOTHING`, [JSON.stringify(rows)]);
  } else {
    const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD;
    const name = process.env.ADMIN_NAME?.trim() || "Beheerder";
    if (email && password && password.length >= 12) {
      await query("INSERT INTO crm_users SELECT 'initial-admin',$1,$2,$3,'admin' WHERE NOT EXISTS (SELECT 1 FROM crm_users WHERE role='admin') ON CONFLICT DO NOTHING", [name, email, hashPassword(password)]);
    }
  }
  return query;
}

export async function sql<T = never>(statement: string, params?: unknown[]) {
  const query = await (cache.crmDb ??= initialize().catch(error => {
    delete cache.crmDb;
    throw error;
  }));
  return (await query<T>(statement, params)).rows;
}

export const publicUser = "id,name,email,role";
export function newId() { return randomUUID(); }
export async function userBySession(value?: string) {
  if (!value) return null;
  const [user] = await sql<User>("SELECT u.id,u.name,u.email,u.role FROM crm_sessions s JOIN crm_users u ON u.id=s.user_id WHERE s.token=$1 AND s.expires>now()", [digest(value)]);
  return user ?? null;
}
export async function readData() {
  const data: Data = { customers: [], suppliers: [], products: [], purchases: [], settings: { name: "", email: "", address: "" }, archived: [] };
  const rows = await sql<{ category: string; body: Record<string, unknown> }>("SELECT category,body FROM crm_records ORDER BY body->>'date' DESC NULLS LAST, id DESC");
  for (const { category, body } of rows) {
    if (category === "settings") data.settings = body as Settings;
    else if (body.archivedAt) data.archived.push({ group: category, record: body as never });
    else if (category === "customers" || category === "suppliers" || category === "products" || category === "purchases") {
      (data[category] as unknown[]).push(body);
    }
  }
  for (const group of [data.customers, data.suppliers, data.products]) group.sort((a,b) => a.name.localeCompare(b.name, "nl"));
  data.purchases.sort((a,b) => b.date.localeCompare(a.date) || b.number.localeCompare(a.number, "nl", { numeric: true }));
  return data;
}
