// Potjes: geld verdelen van wat je overhebt en er later uit betalen.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const shots=process.env.SHOTS,b=await chromium.launch(),errs=[],c=await b.newContext({viewport:{width:390,height:844},locale:'nl-NL',reducedMotion:'reduce'}),p=await c.newPage();
c.setDefaultTimeout(5000);p.on('pageerror',e=>{errs.push(e.message);console.log(e.stack)});if(!shots)await p.route('https://fonts.g*/**',r=>r.abort());
await p.clock.setFixedTime(new Date(2026,11,10,12));await p.goto(new URL('public/index.html',import.meta.url).href);
const dicht=d=>p.waitForSelector(d,{state:'hidden'}),has=async(s,t)=>assert.ok((await p.innerText(s)).replace(/\s+/g,' ').includes(t),`${s} mist "${t}": ${await p.innerText(s)}`),shot=n=>shots&&p.screenshot({path:`${shots}/${n}.png`});
const db=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('huishoudboekje'))),inleg=async()=>Object.entries(await db()).filter(([k])=>k.startsWith('inleg/'));
await p.fill('#inaam','Sam');await p.click('#fIn .vol');await dicht('#inlog');
const cat=async(s,n,b)=>{await p.locator(`#lijst [data-nieuw=${s}]`).click();await p.fill('#pnaam',n);await p.fill('#pbudget',b);await p.click('#fPot .vol');await dicht('#dPot')};
await cat('in','Salaris','2000');await cat('uit','Eten','500'); // vrij: 1500
await has('#menu','Maak een potje');await p.click('#menu [data-ga=potjes]');
const maak=async(n,icoon,per)=>{await p.click('#plus');assert.ok(!await p.isVisible('#dbedrag')&&!await p.isVisible('#ddatum'));await p.fill('#dnaam',n);await p.locator(`label:has([name=dicoon][value=${icoon}])`).click();if(per){await p.fill('#sbedrag',per);await p.selectOption('#sdag','15')}await p.click('#fDoel .vol');await dicht('#dDoel');await has('#titel',n);await p.click('.terug');if(!await p.isVisible('.potten'))await p.click('#menu [data-ga=potjes]')};
await p.click('#plus');await p.click('#fDoel .vol');await has('#eDoel','Geef het potje een naam');await p.click('#fDoel [data-dicht]');
await maak('Kleding','kleding');await maak('Boodschappen','mand');await has('#inhoud','Nog vrij in december');await has('#inhoud','€ 1.500');

// verdelen
await p.click('[data-verdeel]');await has('#dover','Nog € 1.500 te verdelen');const v=p.locator('#drijen input');
await p.click('#fDeel .vol');await has('#eDeel','minstens één');await v.nth(0).fill('1400');await v.nth(1).fill('200');await has('#dover','€ 100 te veel');await p.click('#fDeel .vol');await has('#eDeel','meer dan je overhebt');
await p.click('#gelijk');assert.equal(await v.nth(0).inputValue(),'750,00');await v.nth(0).fill('150');await v.nth(1).fill('100');await has('#dover','Nog € 1.250');assert.equal(await p.innerText('#eDeel'),'');await shot('pot1');await p.click('#fDeel .vol');await dicht('#dDeel');
await has('#inhoud','€ 1.250');await has('#inhoud','In je potjes € 250');await shot('pot2');
// geld in een potje gaat van 'Over' af
await p.click('.terug');await has('#kop','€ 1.750');await has('#menu','Potjes € 250');

// uit een potje betalen: gaat niet nog eens van de maand af
await p.locator('.potrij button',{hasText:'Kleding'}).click();await p.click('[data-betaal]');assert.ok(await p.isVisible('#uitpotje'));await p.fill('#bedrag','160');await p.fill('#wat','Jas');await p.click('#fPost .vol');await has('#ePost','Er zit € 150 in dit potje');
await p.fill('#bedrag','60');await p.click('#fPost .vol');await dicht('#dPost');await has('#inhoud','€ 90');await has('#inhoud','Betaald: Jas');await shot('pot3');
await p.click('.terug');await has('#kop','€ 1.750');await has('#menu','uit potje Kleding');
// bedrag wijzigen loopt mee, en de grens telt de oude betaling niet dubbel
await p.locator('#menu .rij',{hasText:'Jas'}).first().click();await p.fill('#bedrag','150');await p.click('#fPost .vol');await dicht('#dPost');assert.deepEqual((await inleg()).filter(([,x])=>x.uit).map(([,x])=>x.c),[-15000]);await has('#kop','€ 1.750');
// toch van de maand betalen: potje weer vol, maand omlaag
await p.locator('#menu .rij',{hasText:'Jas'}).first().click();await p.selectOption('#uitpotje','');await p.click('#fPost .vol');await dicht('#dPost');assert.equal((await inleg()).filter(([,x])=>x.uit).length,0);await has('#kop','€ 1.600');
// terug naar het potje, verwijderen en ongedaan maken
await p.locator('#menu .rij',{hasText:'Jas'}).first().click();await p.selectOption('#uitpotje',{label:'Potje Kleding (€ 150)'});await p.click('#fPost .vol');await dicht('#dPost');await has('#kop','€ 1.750');
await p.locator('#menu .rij',{hasText:'Jas'}).first().click();await p.click('#wis');await dicht('#dPost');assert.equal((await inleg()).length,2);await p.click('#toast button');assert.equal((await inleg()).length,3);await has('#kop','€ 1.750');
// niet bij inkomen of iets dat terugkomt
await p.click('#plus');assert.ok(await p.isVisible('#lpotje'));await p.locator('label:has([name=per][value=maand])').click();assert.ok(!await p.isVisible('#lpotje'));await p.locator('label:has([name=per][value=""])').click();await p.locator('label:has([name=soort][value=in])').click();assert.ok(!await p.isVisible('#lpotje'));await p.click('#fPost [data-dicht]');
// eruit halen kan niet verder dan leeg
await p.locator('.potrij button',{hasText:'Boodschappen'}).click();await p.click('#plus');await has('#dInleg','Eruit');await p.locator('label:has([name=richting][value="-1"])').click();await p.fill('#ibedrag','101');await p.click('#fInleg .vol');await has('#eInleg','Er zit € 100');await p.fill('#ibedrag','40');await p.click('#fInleg .vol');await dicht('#dInleg');await has('#inhoud','€ 60');
// elke maand vanzelf aanvullen, zonder einde
await p.click('.acties [data-doelwijzig]');await p.fill('#sbedrag','50');await p.selectOption('#sdag','15');await p.click('#fDoel .vol');await dicht('#dDoel');const pl=(await inleg()).find(([,x])=>x.per)[1];assert.deepEqual([pl.start,pl.eind],['2026-12-15',undefined]);await has('#inhoud','komt di 15 dec');
// potjes staan niet tussen de spaardoelen, en tellen mee in de vooruitblik
await p.click('.terug');await p.click('#menu [data-ga=sparen]');assert.ok(!(await p.innerText('#inhoud')).includes('Kleding'));await p.click('.terug');await p.click('#menu [data-ga=vooruit]');await has('#inhoud','Sparen en potjes');
assert.deepEqual((await p.locator('#inhoud .jr b').allInnerTexts()).slice(0,3).map(t=>+t.replace(/[^\d]/g,'')),[1240,1450,1450]); // december: 1500 - 150 - 60 - 50
await p.click('.terug');await p.locator('.potrij button',{hasText:'Kleding'}).click();await p.click('.acties [data-doelwijzig]');await has('#doelweg','Verwijder potje');await p.click('#doelweg');await dicht('#dDoel');await has('#titel','Potjes');await p.click('#toast button');await has('#inhoud','Kleding');
assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errs,[]);await b.close();console.log('potjes ok');
