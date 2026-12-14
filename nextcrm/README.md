# De Jong Interieur CRM

Deze applicatie is gebaseerd op [NextCRM](https://github.com/pdovhomilja/nextcrm-app), versie 0.51.0, met MIT-licentie. De upstream broncode, documentatie en licentie zijn opgenomen in deze map; de wijzigingen voor De Jong Interieur bevatten huisstijl, logo, Nederlandse interface, Europe/Amsterdam-tijdzone en Nederlandse standaardvaluta.

## Vercel en Neon

Koppel deze map als Vercel Root Directory (`nextcrm`). Gebruik Node.js 24.x en een Neon PostgreSQL connection string met pooling voor runtime. Neon ondersteunt de benodigde `vector`-extensie. Prisma-migraties worden bij de build uitgevoerd.

Vereiste productievariabelen:

- `DATABASE_URL`: gepoolde Neon-URL
- `BETTER_AUTH_SECRET`: willekeurige lange geheime waarde
- `BETTER_AUTH_URL` en `NEXT_PUBLIC_APP_URL`: de publieke applicatie-URL
- `NEXT_PUBLIC_APP_NAME=De Jong Interieur`
- `RESEND_API_KEY` en `EMAIL_FROM`: nodig om inlogcodes per e-mail te versturen

Maak voor lokaal gebruik een `.env` op basis van `.env.example`. `pnpm db:up`, `pnpm db:migrate` en `pnpm db:seed` bereiden de lokale database voor. De eerste aangemaakte gebruiker wordt beheerder.

Zie upstream documentatie in `apps/docs/content/docs/` en de MIT-licentie in `LICENSE`.
