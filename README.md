# De Jong Interieur CRM

CRM-applicatie voor De Jong Interieur, gebouwd op de open-source [NextCRM](https://github.com/pdovhomilja/nextcrm-app) codebase (MIT-licentie). De aangepaste applicatie staat in [`nextcrm/`](nextcrm/); de Vercel-projectroot moet naar die map verwijzen.

## Functies

- Bedrijven en contactpersonen, klant- en leveranciersrelaties, leads en verkoopkansen
- Producten, bestellingen, facturen en PDF-uitvoer
- Rapportages, documentbeheer, zoeken, gebruikersrollen, archief/herstel en auditlog
- Nederlandse interface, EUR als standaardvaluta, logo en huisstijl van De Jong Interieur
- PostgreSQL-database via Neon

## Vercel

- Root Directory: `nextcrm`
- Framework: Next.js
- Node.js: 24.x
- Database: bestaande Neon PostgreSQL, met een geïsoleerd `de_jong_interieur`-schema; bestaande `public`-tabellen blijven ongemoeid
- Vereiste omgevingsvariabelen: `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_APP_NAME`, `RESEND_API_KEY`, `EMAIL_FROM`

Database-schemawijzigingen worden tijdens de productiebuild toegepast via de ongepoolde Neon-verbinding; runtime gebruikt de gepoolde URL. Stel ook een geverifieerd Resend-afzenderadres in voor de aanmeldingscode per e-mail. Zie [`nextcrm/.env.example`](nextcrm/.env.example) en [`nextcrm/README.md`](nextcrm/README.md) voor de overige configuratie.

## Lokaal draaien

```sh
cd nextcrm
pnpm install --frozen-lockfile
cp .env.example .env
# Vul de lokale PostgreSQL DATABASE_URL en BETTER_AUTH_SECRET in
pnpm db:up
pnpm db:migrate
pnpm dev
```
