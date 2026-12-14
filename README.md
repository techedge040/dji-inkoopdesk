# Inkoopdesk

Een Nederlandstalige CRM-webapp voor één werkruimte. Beheer klanten, leveranciers en producten. Maak inkooporders en inkoopfacturen met productregels, aantallen en btw. Open een document om het te bewerken, af te drukken, als PDF te openen of als bijlage te verzenden.

## Lokaal proberen

Gebruik Node.js 24.

```bash
npm ci
DEMO_MODE=1 npm run dev
```

Open http://localhost:3000. De demo start met voorbeeldgegevens en een beheerderssessie. Via het profielmenu kun je uitloggen en het inlogscherm bekijken. Herstel- en uitnodigingslinks verschijnen in het demoscherm. Documentverzending gebruikt een simulatie. De lokale database staat in `.data/demo`.

## Draaien op Vercel

1. Importeer deze projectmap in een Vercel-project met het framework **Next.js** en Node.js 24. Gebruik `npm run build` als buildopdracht.
2. Sluit een PostgreSQL-database aan, bijvoorbeeld via Neon in Vercel Marketplace. Voeg de verbinding met schrijfrechten en bij voorkeur een pool toe als `DATABASE_URL`. De applicatie initialiseert het schema bij het eerste gebruik. Geef een eventuele testomgeving een eigen database.
3. Voeg de variabelen uit [.env.example](.env.example) toe. Stel `ADMIN_EMAIL`, `ADMIN_NAME` en een uniek `ADMIN_PASSWORD` van minstens 12 tekens in. De eerste beheerdersaccount wordt eenmalig aangemaakt. Na de eerste succesvolle login kan `ADMIN_PASSWORD` uit de Vercel-configuratie worden verwijderd.
4. Stel `APP_URL` in op de HTTPS-URL van de app. Koppel voor uitnodigingen, wachtwoordherstel en PDF-verzending een Resend-account via `RESEND_API_KEY` en configureer `MAIL_FROM` als geverifieerde afzender.
5. Deploy en log in met de beheerdersaccount. Vul onder **Instellingen** de bedrijfsgegevens in die op de documenten komen en nodig medewerkers uit.

Voor een eigen Node.js-host gebruik je dezelfde variabelen met `npm run build` en `npm start` achter HTTPS. Het databasebestand van de demo is bedoeld voor lokale tests. Op Vercel gebruikt Inkoopdesk een externe PostgreSQL-database.

## Controles

```bash
npm run check
npm run build
```


## EspoCRM

Een eenvoudige open-source CRM-basis is voorbereid in [espocrm/README.md](espocrm/README.md). De officiële Docker-installatie gebruikt MariaDB en blijvende Docker-volumes. Draai EspoCRM op een Docker-server met HTTPS en back-ups. De Next.js/Vercel-app blijft een aparte applicatie.
