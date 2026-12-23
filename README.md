# Huishoudboekje

Een gedeeld huishoudboekje: zelfgemaakte categorieën, posten die per dag, week, maand, kwartaal of jaar terugkomen, een kasboek, kalender, spaardoelen, een jaaroverzicht en taken in huis per persoon.

De hele app zit in `index.html`, zonder bouwstap.

- **Als Claude-artifact**: gegevens staan in de gedeelde database van het artifact (`db`) en lopen live gelijk bij iedereen. Benodigde capabilities: `db` (regel: lezen en schrijven vanaf `interact`), `user` met scope `profile`, en `ui` met `claims: "all"`.
- **Los geopend in een browser**: gegevens blijven in `localStorage` van die browser en worden niet gedeeld.

Bedragen worden opgeslagen in hele centen. Tests: `node test.mjs` en `node test-samen.mjs` (vereist Playwright).
