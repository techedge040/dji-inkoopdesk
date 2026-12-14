# De Jong Interieur CRM

Deze applicatie is gebaseerd op [NextCRM](https://github.com/pdovhomilja/nextcrm-app), versie 0.51.0, met MIT-licentie. De upstream broncode, documentatie en licentie zijn opgenomen in deze map; de wijzigingen voor De Jong Interieur bevatten huisstijl, logo, Nederlandse interface, Europe/Amsterdam-tijdzone en Nederlandse standaardvaluta.

## Vercel en Neon

Koppel deze map als Vercel Root Directory (`nextcrm`). Gebruik Node.js 24.x, `DATABASE_URL` voor de gepoolde runtimeverbinding en `DATABASE_URL_UNPOOLED` voor migraties. De `vercel-build` maakt idempotent het geïsoleerde schema `de_jong_interieur` aan, voert daar Prisma-migraties uit en seedt standaardreferenties alleen als er nog geen gebruikers zijn. De bestaande tabellen in `public` blijven ongemoeid. `NEXTCRM_DB_SCHEMA` kan per Vercel-branch worden ingesteld voor een afgescheiden preview-schema.

Vereiste productievariabelen:

- `DATABASE_URL`: gepoolde Neon-URL
- `DATABASE_URL_UNPOOLED`: directe Neon-URL voor migraties
- `BETTER_AUTH_SECRET`: willekeurige lange geheime waarde
- `BETTER_AUTH_URL` en `NEXT_PUBLIC_APP_URL`: de publieke applicatie-URL
- `NEXT_PUBLIC_APP_NAME=De Jong Interieur`
- `RESEND_API_KEY` en `EMAIL_FROM`: nodig om inlogcodes per e-mail te versturen
- `MINIO_ENDPOINT`, `MINIO_ACCESS_KEY`, `MINIO_SECRET_KEY` en `MINIO_BUCKET`: nodig voor uploads, documenten en PDF-bestanden; zonder die koppeling blijft de CRM te bouwen en melden opslagacties duidelijk dat opslag ontbreekt
- `INNGEST_ID`, `INNGEST_APP_NAME` en de Inngest-sleutels: nodig voor achtergrondtaken en geplande automatiseringen

Maak voor lokaal gebruik een `.env` op basis van `.env.example`. `pnpm db:up`, `pnpm db:migrate` en `pnpm db:seed` bereiden de lokale database voor. De eerste aangemaakte gebruiker wordt beheerder.

Zie upstream documentatie in `apps/docs/content/docs/` en de MIT-licentie in `LICENSE`.
