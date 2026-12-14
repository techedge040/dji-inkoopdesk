# EspoCRM voor Inkoopdesk by TechEdge040

Deze map bevat de officiële EspoCRM Docker-installatie met MariaDB en de daemon voor geplande taken. EspoCRM wordt als aparte applicatie naast de bestaande Vercel-app ingericht. De bestaande Vercel-deployment wordt niet gebruikt voor de PHP-applicatie of voor permanente bestanden.

## Benodigd

- Een server met Docker Engine en Docker Compose v2.
- Een domeinnaam die via HTTPS naar die server verwijst.
- Een reverse proxy met TLS, zoals Caddy of Traefik. Publiceer poort 8080 niet rechtstreeks op internet.
- Een back-uplocatie buiten de server voor database en EspoCRM-bestanden.

## Installatie

1. Kopieer `.env.example` naar `.env` en vul unieke wachtwoorden en de definitieve HTTPS-URL in.
2. Beperk de rechten op `.env` tot de beheerder van de server.
3. Start vanuit deze map met `docker compose up -d`.
4. Configureer de reverse proxy naar `127.0.0.1:8080` en controleer HTTPS.
5. Stel in EspoCRM de bedrijfsgegevens, het logo, e-mailserver en gebruikers in.
6. Configureer en test automatische back-ups voordat je klantgegevens importeert.

De compose-configuratie bewaart de database en applicatiebestanden in Docker-volumes. Neem beide volumes mee in de back-up. Test herstel eerst op een aparte omgeving.

## Inrichting voor TechEdge040

Gebruik EspoCRM Accounts voor bedrijven, Contacts voor contactpersonen en Products voor de productcatalogus. Koppel contactpersonen aan hun bedrijf. Maak in de Entity Manager de benodigde aanvullende velden aan, zoals KvK-nummer, btw-nummer, IBAN, factuuradres en bezoekadres. Gebruik de ingebouwde Sales Orders voor orderbevestigingen. Configureer rollen, audit/stream en e-mailsjablonen voordat de werkruimte in gebruik gaat.

Controleer de EspoCRM-licentie en de licenties van eventuele uitbreidingen voordat je de installatie publiek beschikbaar maakt. Gebruik alleen extensies die passen bij de gekozen licentie.

## Belangrijke instellingen

- Gebruik een actuele, geteste EspoCRM-release in productie en pin de image op een versie zodra de eerste release is gevalideerd.
- Bewaar wachtwoorden en SMTP-sleutels alleen op de host in `.env` of in een secret manager.
- Stel SMTP in met de gewenste afzender en test uitnodigingen en wachtwoordherstel.
- Maak dagelijkse database- en bestandsback-ups met bewaartermijn.
