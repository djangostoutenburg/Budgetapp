# Huishoudboekje

Een gedeeld huishoudboekje: zelfgemaakte categorieën, posten die per dag, week, maand, kwartaal of jaar terugkomen, een kasboek, kalender, spaardoelen, potjes, schulden, een boodschappenlijst, recepten met een weekmenu binnen budget, maandafsluiting, kosten verrekenen, bankafschriften inlezen, reservekopie en Excel, een jaaroverzicht en taken in huis per persoon.

De hele app zit in `public/index.html`, zonder bouwstap.

- **Als Claude-artifact**: gegevens staan in de gedeelde database van het artifact (`db`) en lopen live gelijk bij iedereen. Benodigde capabilities: `db` (regel: lezen en schrijven vanaf `interact`), `user` met scope `profile`, `ui` met `claims: "all"`, en `downloads`.
- **Op een eigen webadres (Firebase)**: `public/firebase.js` regelt accounts met e-mail en wachtwoord, huishoudens en Firestore. `firestore.rules` bepaalt wie wat mag: alleen leden van een huishouden zien de gegevens, en lid word je met een uitnodigingslink die een week werkt.
- **Los geopend in een browser**: gegevens blijven in `localStorage` van die browser en worden niet gedeeld.

Bedragen worden opgeslagen in hele centen. Tests: `node test.mjs`, `node test-samen.mjs`, `node test-loon.mjs`, `node test-vooruit.mjs`, `node test-vanaf.mjs`, `node test-sparen.mjs`, `node test-potjes.mjs`, `node test-perweek.mjs`, `node test-samenleven.mjs`, `node test-bestanden.mjs`, `node test-boodschappen.mjs` en `node test-recepten.mjs` (vereist Playwright).

## Online zetten

`node prijzen.mjs` haalt de nieuwste supermarktprijzen op (bron: [Checkjebon](https://github.com/supermarkt/checkjebon), MIT-licentie) en maakt `public/prijzen.json`; dat bestand staat niet in git. De recepten en ingrediënten staan in `public/recepten.json` (hoeveelheden voor 4 personen); `prijzen.mjs` zoekt bij elk ingrediënt de passende producten, dus draai het opnieuw als je ingrediënten wijzigt. Daarna: `firebase deploy --only firestore:rules,hosting` zet de regels en de app live op https://budgetten-app.web.app. In de Firebase-console moet inloggen met e-mail en wachtwoord aanstaan.

Test met de emulators: `firebase emulators:exec --project demo-budget 'node test-firebase.mjs'`. Zonder toegang tot gstatic.com wijst `FIREBASE_SDK` naar de map van het npm-pakket `firebase`.

### Recepten toevoegen

`node recepten.mjs` controleert het receptenboek en zegt tot welke dag er nieuwe recepten klaarstaan. `node recepten.mjs nieuw.txt` voegt recepten toe; bovenin `recepten.mjs` staat hoe zo'n bestand eruitziet. Elke dag verschijnen er 2, aansluitend op de laatste dag die al klaarstaat (veld `d`). Op het eigen webadres haalt de app het nieuwste boek uit deze repository, dus daarvoor hoeft de app niet opnieuw geplaatst te worden. Alleen ingrediënten gebruiken die al in het boek staan: anders kloppen de prijzen niet meer.
