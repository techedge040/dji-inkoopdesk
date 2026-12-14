import { NextRequest, NextResponse } from "next/server";
import { z, ZodError } from "zod";
import { demoMode, digest, hashPassword, newId, publicUser, readData, sql, token, userBySession, verifyPassword } from "../../../lib/db";
import { kindName, type Party, type Product, type Purchase, type User } from "../../../lib/model";
import { deliver, makePdf } from "../../../lib/mail";

export const runtime = "nodejs";
const cookie = "inkoopdesk_session";
const email = z.email().max(254).trim().toLowerCase();
const text = (max: number) => z.string().trim().max(max);
const password = z.string().min(12).max(128);
const idSchema = text(100).min(1);
const recordGroup = z.enum(["customers", "suppliers", "products", "purchases", "settings"]);
const contact = z.object({ id: idSchema.optional(), firstName: text(80).min(1), lastName: text(80).min(1), email: z.union([email, z.literal("")]), phone: text(50) });
const party = z.object({ name: text(160).min(1), tradeName: text(160).optional().default(""), email: z.union([email, z.literal("")]).optional().default(""), emails: z.array(z.union([email,z.literal("")])).max(10).optional().default([]), phone: text(50).optional().default(""), address: text(350).optional().default(""), postalCode: text(20).optional().default(""), city: text(100).optional().default(""), country: text(100).optional().default("Nederland"), visitAddress: text(350).optional().default(""), kvk: text(30).optional().default(""), vatNumber: text(30).optional().default(""), iban: text(34).optional().default(""), contacts: z.array(contact).max(100).optional().default([]) });
const product = z.object({ name: text(100).min(1), sku: text(80), image: z.string().max(2_000_000).optional().default(""), price: z.number().min(0).max(1_000_000), tax: z.number().min(0).max(100) });
const doc = z.object({
  kind: z.enum(["order", "invoice"]), supplierId: idSchema, date: z.iso.date(), note: text(2000),
  lines: z.array(z.object({ productId: idSchema, qty: z.number().min(.001).max(100_000), price: z.number().min(0).max(1_000_000), tax: z.number().min(0).max(100) })).min(1).max(100),
});
const settings = z.object({ name: text(120).min(1), email: z.union([email, z.literal("")]), address: text(350), logo: z.string().max(2_000_000).optional().default(""), socials: z.array(z.object({ label: text(40), url: z.string().url().max(300) })).max(10).optional().default([]), orderSubject: text(200).optional().default("Orderbevestiging {number}"), orderTemplate: text(5000).optional().default("Beste {contact},\n\nHierbij ontvang je orderbevestiging {number}.\n\nMet vriendelijke groet,\n{company}"), resetSubject: text(200).optional().default("Wachtwoordherstel Inkoopdesk"), resetTemplate: text(3000).optional().default("Hallo {name},\n\nStel binnen één uur je wachtwoord in via deze link:\n{link}\n\nGroet,\n{company}") });
const json = (body: object, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
const fail = (error: string, status = 400) => json({ error }, status);
type Context = { params: Promise<{ action: string }> };
const maxAge = 60 * 60 * 24 * 7;

async function startSession(user: User) {
  const value = token();
  await sql("INSERT INTO crm_sessions VALUES ($1,$2,now()+interval '7 days')", [digest(value), user.id]);
  const result = json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  result.cookies.set(cookie, value, { httpOnly: true, secure: process.env.NODE_ENV === "production" && !demoMode, maxAge, sameSite: "lax", path: "/" });
  return result;
}

async function throttle(key: string, max: number) {
  const [row] = await sql<{ hits: number }>(`INSERT INTO crm_limits VALUES ($1,1,now()+interval '15 minutes')
    ON CONFLICT (key) DO UPDATE SET hits=CASE WHEN crm_limits.expires<=now() THEN 1 ELSE crm_limits.hits+1 END,
    expires=CASE WHEN crm_limits.expires<=now() THEN now()+interval '15 minutes' ELSE crm_limits.expires END RETURNING hits`, [digest(key)]);
  return row.hits <= max;
}

async function resetLink(user: User, invite: boolean) {
  const base = process.env.APP_URL || (demoMode ? "" : null);
  if (base === null) throw new Error("APP_URL ontbreekt voor e-mail.");
  const value = token();
  const path = "/?reset=" + encodeURIComponent(value);
  await sql("INSERT INTO crm_resets VALUES ($1,$2,now()+interval '1 hour') ON CONFLICT (user_id) DO UPDATE SET token=excluded.token,expires=excluded.expires", [digest(value), user.id]);
  if (demoMode) return path;
  const link = new URL(path, base).toString();
  await deliver({
    to: user.email, key: "account-" + digest(value),
    subject: invite ? "Je uitnodiging voor Inkoopdesk" : "Inkoopdesk wachtwoordherstel",
    text: `Hallo ${user.name},\n\nStel binnen één uur je wachtwoord in via deze link:\n${link}\n\nGroet,\nInkoopdesk`,
  });
}

async function audit(user: User, action: string, entity: string, entityId?: string, detail?: string) {
  await sql("INSERT INTO crm_audit (id,user_id,user_name,action,entity,entity_id,detail) VALUES ($1,$2,$3,$4,$5,$6,$7)", [newId(), user.id, user.name, action, entity, entityId || null, detail || null]);
}

async function getRecord<T>(category: string, id: string) {
  const [row] = await sql<{ body: T }>("SELECT body FROM crm_records WHERE category=$1 AND id=$2", [category, id]);
  return row?.body;
}

export async function GET(req: NextRequest, context: Context) {
  try {
    const { action } = await context.params;
    const user = await userBySession(req.cookies.get(cookie)?.value);
    if (action === "session") return json({ user, demo: demoMode && !user });
    if (!user) return fail("Log in om verder te gaan.", 401);
    if (action === "data") return json({ data: await readData(), demo: demoMode });
    if (action === "audit" && user.role === "admin") return json({ events: await sql("SELECT id,user_name,action,entity,entity_id,detail,created_at FROM crm_audit ORDER BY created_at DESC LIMIT 200") });
    if (action === "users" && user.role === "admin") return json({ users: await sql<User>("SELECT " + publicUser + " FROM crm_users ORDER BY name") });
    if (action === "pdf") {
      const purchase = await getRecord<Purchase>("purchases", idSchema.parse(req.nextUrl.searchParams.get("id")));
      if (!purchase) return fail("Document niet gevonden.", 404);
      const file = await makePdf(purchase, (await readData()).settings);
      return new NextResponse(new Uint8Array(file), { headers: {
        "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${purchase.number}.pdf"`, "Cache-Control": "no-store",
      } });
    }
    return fail("Pagina niet gevonden.", 404);
  } catch (error) {
    if (!(error instanceof ZodError)) console.error("GET CRM", error instanceof Error ? error.message : "unknown");
    return fail(error instanceof ZodError ? "Controleer je invoer." : "De gegevens konden niet worden geladen.", error instanceof ZodError ? 400 : 500);
  }
}

export async function POST(req: NextRequest, context: Context) {
  const { action } = await context.params;
  try {
    if (!req.headers.get("content-type")?.startsWith("application/json") || req.headers.get("sec-fetch-site") === "cross-site") return fail("Ongeldig verzoek.", 415);
    if (Number(req.headers.get("content-length")) > 100_000) return fail("Het verzoek is te groot.", 413);
    const raw = await req.text();
    if (raw.length > 100_000) return fail("Het verzoek is te groot.", 413);
    const body = JSON.parse(raw);
    const session = req.cookies.get(cookie)?.value;
    if (action === "demo" && demoMode) {
      const [user] = await sql<User>("SELECT " + publicUser + " FROM crm_users WHERE id='demo'");
      return startSession(user);
    }
    if (action === "login") {
      const input = z.object({ email, password: z.string().min(1).max(128) }).parse(body);
      if (!await throttle("login:" + input.email, 10)) return fail("Te veel pogingen. Probeer het over 15 minuten opnieuw.", 429);
      const [user] = await sql<User & { password: string | null }>("SELECT " + publicUser + ",password FROM crm_users WHERE email=$1", [input.email]);
      if (!verifyPassword(input.password, user?.password) || !user) return fail("E-mailadres of wachtwoord is onjuist.", 401);
      return startSession(user);
    }
    if (action === "logout") {
      const current = await userBySession(session);
      if (current) await audit(current, "uitloggen", "account", current.id, current.email);
      if (session) await sql("DELETE FROM crm_sessions WHERE token=$1", [digest(session)]);
      const result = json({ ok: true });
      result.cookies.delete(cookie);
      return result;
    }
    if (action === "forgot") {
      const input = z.object({ email }).parse(body);
      const allowed = await throttle("forgot:" + input.email, 3);
      if (allowed) {
        const [user] = await sql<User>("SELECT " + publicUser + " FROM crm_users WHERE email=$1", [input.email]);
        if (user) {
          try {
            const link = await resetLink(user, false);
            if (link) return json({ ok: true, link });
          } catch { console.error("Wachtwoordherstel: e-mail kon niet worden verzonden."); }
        }
      }
      return json({ ok: true });
    }
    if (action === "reset") {
      const input = z.object({ token: z.string().length(43), password }).parse(body);
      const [changed] = await sql<{ id: string }>(`WITH reset AS (
        DELETE FROM crm_resets WHERE token=$1 AND expires>now() RETURNING user_id
      ), updated AS (
        UPDATE crm_users u SET password=$2 FROM reset WHERE u.id=reset.user_id RETURNING u.id
      ), cleared AS (
        DELETE FROM crm_sessions s USING updated WHERE s.user_id=updated.id
      ) SELECT id FROM updated`, [digest(input.token), hashPassword(input.password)]);
      if (!changed) return fail("Deze link is verlopen of al gebruikt.");
      if (session) await sql("DELETE FROM crm_sessions WHERE token=$1", [digest(session)]);
      const result = json({ ok: true });
      result.cookies.delete(cookie);
      return result;
    }

    const user = await userBySession(session);
    if (!user) return fail("Log in om verder te gaan.", 401);

    if (action === "restore") {
      const { group, id } = z.object({ group: recordGroup.exclude(["settings"]), id: idSchema }).parse(body);
      const [restored] = await sql("UPDATE crm_records SET body=body-'archivedAt' WHERE category=$1 AND id=$2 AND body ? 'archivedAt' RETURNING id", [group, id]);
      if (!restored) return fail("Gearchiveerd item niet gevonden.", 404);
      await audit(user, "hersteld", group, id);
      return json({ ok: true });
    }
    if (action === "profile") {
      const input = z.object({ name: text(120).min(1), email }).parse(body);
      const [updated] = await sql<User>("UPDATE crm_users SET name=$1,email=$2 WHERE id=$3 RETURNING " + publicUser, [input.name, input.email, user.id]);
      await audit(user, "profiel gewijzigd", "account", user.id);
      return json({ user: updated });
    }
    if (action === "password") {
      const input = z.object({ current: z.string().min(1).max(128), next: password }).parse(body);
      const [account] = await sql<{ password: string | null }>("SELECT password FROM crm_users WHERE id=$1", [user.id]);
      if (!verifyPassword(input.current, account?.password)) return fail("Het huidige wachtwoord is onjuist.", 401);
      await sql("UPDATE crm_users SET password=$1 WHERE id=$2", [hashPassword(input.next), user.id]);
      await audit(user, "wachtwoord gewijzigd", "account", user.id);
      return json({ ok: true });
    }
    if (action === "invite" && user.role === "admin") {
      const input = z.object({ name: text(120).min(1), email }).parse(body);
      const [account] = await sql<User>(`INSERT INTO crm_users VALUES ($1,$2,$3,NULL,'member')
        ON CONFLICT (email) DO UPDATE SET name=excluded.name WHERE crm_users.password IS NULL
        RETURNING ${publicUser}`, [newId(), input.name, input.email]);
      if (!account) return fail("Dit e-mailadres heeft al een account.", 409);
      const link = await resetLink(account, true);
      return json({ ok: true, link });
    }

    if (action === "save") {
      const { group, id, value } = z.object({ group: recordGroup, id: idSchema.optional(), value: z.unknown() }).parse(body);
      const recordId = group === "settings" ? "settings" : id || newId();
      let record: object;
      if (group === "settings") {
        if (user.role !== "admin") return fail("Alleen beheerders kunnen dit aanpassen.", 403);
        record = settings.parse(value);
      } else if (group === "products") record = product.parse(value);
      else if (group === "purchases") {
        const input = doc.parse(value);
        const existing = id ? await getRecord<Purchase>("purchases", id) : undefined;
        if (id && !existing) return fail("Document niet gevonden.", 404);
        if (existing?.sentAt) return fail("Dit document is al verstuurd.", 409);
        if (existing && existing.kind !== input.kind) return fail("Het documenttype kan niet worden gewijzigd.");
        const supplier = await getRecord<Party>("suppliers", input.supplierId) ?? (existing?.supplierId === input.supplierId ? existing.supplier : undefined);
        if (!supplier) return fail("Selecteer een leverancier.");
        const lines = [];
        for (const line of input.lines) {
          const selected = await getRecord<Product>("products", line.productId);
          const name = selected?.name ?? existing?.lines.find(previous => previous.productId === line.productId)?.name;
          if (!name) return fail("Selecteer een product voor iedere regel.");
          lines.push({ ...line, name });
        }
        let number = existing?.number;
        if (!number) {
          const [sequence] = await sql<{ number: string }>("SELECT nextval('crm_document_number') AS number");
          number = (input.kind === "order" ? "IO-" : "IF-") + input.date.slice(0, 4) + "-" + String(sequence.number).padStart(3, "0");
        }
        record = { ...input, supplier, lines, number };
      } else record = party.parse(value);
      const saved = await sql<{ id: string }>(`INSERT INTO crm_records VALUES ($1,$2,$3)
        ON CONFLICT (category,id) DO UPDATE SET body=excluded.body
        WHERE crm_records.category<>'purchases' OR NOT (crm_records.body ?| array['sentAt','sending'])
        RETURNING id`, [group, recordId, JSON.stringify({ ...record, id: recordId })]);
      if (saved.length) await audit(user, id ? "gewijzigd" : "aangemaakt", group, recordId);
      return saved.length ? json({ id: recordId }) : fail("Dit document wordt verstuurd of is al verstuurd.", 409);
    }

    if (action === "delete") {
      const { group, id } = z.object({ group: recordGroup.exclude(["settings"]), id: idSchema }).parse(body);
      const [archived] = await sql("UPDATE crm_records SET body=jsonb_set(body,'{archivedAt}',to_jsonb(now()::text)) WHERE category=$1 AND id=$2 AND NOT (body ? 'archivedAt') AND (category<>'purchases' OR NOT (body ?| array['sending'])) RETURNING id", [group, id]);
      if (!archived) return fail("Item niet gevonden of al gearchiveerd.", 404);
      await audit(user, "gearchiveerd", group, id);
      return json({ ok: true });
    }

    if (action === "send") {
      const { id, to } = z.object({ id: idSchema, to: email }).parse(body);
      const [claimed] = await sql<{ body: Purchase }>(`UPDATE crm_records SET body=jsonb_set(body,'{sending}',to_jsonb(now()))
        WHERE category='purchases' AND id=$1 AND NOT (body ? 'sentAt')
          AND (NOT (body ? 'sending') OR (body->>'sending')::timestamptz < now() - interval '2 minutes') RETURNING body`, [id]);
      if (!claimed) return fail("Het document is al verstuurd, wordt verstuurd of bestaat niet.", 409);
      try {
        if (!demoMode) {
          const purchase = claimed.body;
          const company = (await readData()).settings;
          const pdf = await makePdf(purchase, company);
          await deliver({
            to, key: "purchase-" + id,
            subject: kindName[purchase.kind] + " " + purchase.number,
            text: `Hallo,\n\nIn de bijlage staat ${purchase.number}.\n\nMet vriendelijke groet,\n${company.name || user.name}`,
            attachment: { filename: purchase.number + ".pdf", content: pdf.toString("base64") },
          });
        }
        await sql("UPDATE crm_records SET body=jsonb_set(body - 'sending','{sentAt}',to_jsonb(now())) WHERE category='purchases' AND id=$1", [id]);
      } catch (error) {
        await sql("UPDATE crm_records SET body=body - 'sending' WHERE category='purchases' AND id=$1", [id]);
        return fail(error instanceof Error ? error.message : "Verzenden is mislukt.", 502);
      }
      return json({ ok: true, demo: demoMode });
    }
    return fail("Actie niet gevonden.", 404);
  } catch (error) {
    if (error instanceof ZodError || error instanceof SyntaxError) return fail("Controleer de verplichte velden en ingevoerde waarden.");
    const message = error instanceof Error ? error.message : "";
    if (/^(E-mail is|De e-mailprovider|APP_URL)/.test(message)) return fail(message, 502);
    console.error("POST CRM", message || "unknown");
    return fail("De actie kon niet worden uitgevoerd. Probeer het opnieuw.", 500);
  }
}
