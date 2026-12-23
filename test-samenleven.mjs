// Boodschappenlijst, maand afsluiten, verrekenen, schulden en beloning bij taken.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const {chromium}=createRequire(import.meta.url)('playwright');
const shots=process.env.SHOTS,b=await chromium.launch(),errs=[],c=await b.newContext({viewport:{width:390,height:844},locale:'nl-NL',reducedMotion:'reduce',acceptDownloads:true}),p=await c.newPage();
c.setDefaultTimeout(5000);p.on('pageerror',e=>{errs.push(e.message);console.log(e.stack)});if(!shots)await p.route('https://fonts.g*/**',r=>r.abort());
const url=new URL('public/index.html',import.meta.url).href,tijd=(...d)=>p.clock.setFixedTime(new Date(...d,12));
const dicht=d=>p.waitForSelector(d,{state:'hidden'}),has=(s,t)=>p.waitForFunction(([s,t])=>document.querySelector(s)?.innerText.replace(/\s+/g,' ').includes(t),[s,t],{timeout:4000}).catch(async()=>assert.fail(`${s} mist "${t}": ${await p.innerText(s)}`)),shot=n=>shots&&p.screenshot({path:`${shots}/${n}.png`});
const db=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('huishoudboekje'))||{}),telt=async k=>Object.keys(await db()).filter(x=>x.startsWith(k)).length,kies=(n,v)=>p.locator(`label:has([name=${n}][value="${v}"])`).click();
const cat=async(s,n,x)=>{await p.locator(`#lijst [data-nieuw=${s}]`).click();await p.fill('#pnaam',n);await p.fill('#pbudget',x);await p.click('#fPot .vol');await dicht('#dPot')};
const ga=r=>p.evaluate(r=>location.hash=r,r);
await tijd(2026,10,20);await p.goto(url);await p.fill('#inaam','Sam');await p.click('#fIn .vol');await dicht('#inlog');
const terug=()=>p.click('.terug'),naar=r=>p.click(`#menu [data-ga=${r}]`);
await cat('in','Salaris','2000');await cat('uit','Eten','300');
await naar('samen');for(const n of['Noor','Finn']){await p.click('#plus');await p.fill('#lnaam',n);await p.click('#fLid .vol');await dicht('#dLid')}await terug();

// boodschappenlijst
await naar('lijst');assert.ok(!await p.isVisible('#plus'));await p.fill('#lwat','Melk, 1,5 liter cola, Brood');await p.press('#lwat','Enter');await has('#inhoud','1,5 liter cola');assert.equal(await telt('huis/bs-'),3);
await p.fill('#lwat','melk');await p.press('#lwat','Enter');await has('#toast','stond er al op');assert.equal(await telt('huis/bs-'),3);
await p.fill('#lwat','half getypt');for(const n of['Melk','Brood'])await p.locator('#inhoud .taak',{hasText:n}).locator('.vink').click();await has('#inhoud','In de kar');assert.equal(await p.inputValue('#lwat'),'half getypt');await shot('x1');
await p.click('#plus');assert.equal(await p.inputValue('#wat'),'Boodschappen');assert.ok(await p.locator('#chips label',{hasText:'Eten'}).locator('input').isChecked());await p.fill('#bedrag','320');await p.click('#fPost .vol');await dicht('#dPost');
assert.equal(await telt('huis/bs-'),1);await has('#inhoud','cola');assert.ok(!(await p.innerText('#inhoud')).includes('Melk'));await p.locator('[data-lw]').click();await has('#inhoud','leeg');await p.click('#toast button');await has('#inhoud','cola');
await terug();await has('#menu','1 ding te halen');

// verrekenen: 100 voor drie personen, een cent te veel gaat niet verloren
const deel=async(bedrag,wat,wie,niet)=>{await p.click('#plus');await p.fill('#bedrag',bedrag);await p.fill('#wat',wat);assert.ok(!await p.isVisible('#deelvak'));await p.click('#ldeel');await p.selectOption('#betaler',{label:wie});if(niet)await p.locator('#delers label',{hasText:niet}).click();await p.click('#fPost .vol');await dicht('#dPost')};
await deel('100','Uitje','Sam');await deel('30','Pizza','Noor','Finn');
await has('#menu','Finn betaalt € 33,33 aan Sam');await naar('verrekenen');await has('#inhoud','Voorgeschoten');await has('#inhoud','samen gedeeld');await shot('x2');
let v=(await p.locator('#inhoud .kaart').allInnerTexts()).join(' ').replace(/\s+/g,' ');assert.ok(v.includes('Finn betaalt aan Sam € 33,33')&&v.includes('Noor betaalt aan Sam € 18,33'),v); // 100: 33,34+33,33+33,33; Noor -33,33+30-15
await p.click('[data-vr="1"]');await has('#inhoud','Al betaald');assert.equal(await p.locator('#inhoud .kaart').count(),1);await p.click('[data-vr="1"]');await has('#inhoud','Alles is verrekend');await p.locator('[data-vrw]').first().click();await p.waitForSelector('[data-vr="1"]');await p.click('#toast button');await has('#inhoud','Alles is verrekend');
await terug();await p.locator('#menu .rij',{hasText:'Pizza'}).first().click();assert.ok(await p.isChecked('#deel'));assert.deepEqual(await p.locator('#delers input').evaluateAll(l=>l.map(e=>e.checked)),[true,true,false]);assert.equal(await p.locator('#betaler option:checked').innerText(),'Noor');await p.click('#ldeel');await p.click('#fPost .vol');await dicht('#dPost');await has('#menu','aan');
assert.equal(Object.values(await db()).filter(x=>x.deel).length,1);

// schuld, met vaste aflossing die vanzelf stopt
await naar('schulden');await p.click('#plus');await has('#dDoel','Hele schuld, met rente');await p.fill('#dnaam','Auto lening');await p.fill('#dbedrag','300');await p.fill('#sbedrag','100');await p.selectOption('#sdag','25');await p.click('#fDoel .vol');await dicht('#dDoel');
await has('#inhoud','Nog te betalen');await has('#inhoud','Zo ben je klaar in januari 2027');await p.click('#plus');await has('#dInleg','Aflossen');await p.fill('#ibedrag','50');await p.click('#fInleg .vol');await dicht('#dInleg');await has('#inhoud','€ 250');await shot('x3');
await terug();if(!await p.isVisible('#lijst')){assert.equal(await p.innerText('#titel'),'Schulden');await terug()}await has('#menu','€ 250 nog af te lossen');await naar('sparen');assert.ok(!(await p.innerText('#inhoud')).includes('Auto'));await terug();
await naar('vooruit');await has('#inhoud','Sparen en aflossen € 150');await has('#inhoud','schuld aflossen');await terug();

// zakgeld: potje van Finn, beloning bij een taak
await naar('potjes');await p.click('#plus');await p.fill('#dnaam','Zakgeld');await p.selectOption('#dlid',{label:'Finn'});await p.click('#fDoel .vol');await dicht('#dDoel');await ga('');
await naar('taken');await p.click('#plus');await p.fill('#ttitel','Vaatwasser');await p.locator('#twie label',{hasText:'Noor'}).click();await p.fill('#tgeld','2,50');await p.click('#fTaak .vol');await has('#eTaak','Noor heeft nog geen eigen potje');
await p.locator('#twie label',{hasText:'Finn'}).click();await p.click('#fTaak .vol');await dicht('#dTaak');await has('#inhoud','verdient € 2,50');await p.locator('#inhoud [data-vink]').click();await has('#toast','€ 2,50 in potje Zakgeld');
await terug();await has('#menu','Zakgeld € 2,50');await naar('taken');await p.locator('#inhoud [data-vink]').click();await p.waitForFunction(()=>!Object.values(JSON.parse(localStorage.getItem('huishoudboekje'))).some(x=>x.taak)); // weer open: geld terug
await p.locator('#inhoud [data-vink]').click();await p.click('#toast button');await p.waitForFunction(()=>!Object.values(JSON.parse(localStorage.getItem('huishoudboekje'))).some(x=>x.taak));await p.locator('#inhoud [data-vink]').click();await terug();
await p.locator('.potrij button').click();await has('#inhoud','Verdiend: Vaatwasser');await ga('');

// maand afsluiten: in december staat november klaar
await tijd(2026,11,3);await p.goto(url);await dicht('#inlog');await has('#menu','November afsluiten');await p.click('[data-sluitm]');await has('#titel','Maand afsluiten');await has('#inhoud','Boven budget');await has('#inhoud','€ 320 van € 300');await has('#inhoud','Tekort');await shot('x4');
await p.click('#plus');await has('#inhoud','Afgesloten op 3 december');assert.ok(!await p.isVisible('#plus'));await terug();await has('#kop','november');
await p.click('#kop [data-stap="1"]');assert.ok(!await p.isVisible('[data-sluitm]'));await ga('afsluiten');await has('#inhoud','loopt nog');await p.click('#inhoud [data-sluitm]');await p.click('[data-open]');await p.waitForSelector('#plus:not([hidden])');
// met geld over: ook over een spaardoel verdelen, nooit meer dan nodig
await ga('');await has('#kop','november');await p.click('#plus');await kies('soort','in');await p.fill('#bedrag','2000');await p.click('#fPost .vol');await dicht('#dPost');await naar('sparen');await p.click('#plus');await p.fill('#dnaam','Fiets');await p.fill('#dbedrag','40');await p.click('#fDoel .vol');await dicht('#dDoel');await ga('afsluiten');
await has('#inhoud','Verdeel wat je overhebt');await p.click('[data-verdeel]');await has('#drijen','nog € 40 te gaan');await p.locator('#drijen input').nth(1).fill('41');await p.click('#fDeel .vol');await has('#eDeel','Voor Fiets is nog maar € 40 nodig');await p.click('#gelijk');assert.equal(await p.locator('#drijen input').nth(1).inputValue(),'40,00');await p.click('#fDeel .vol');await dicht('#dDeel');
assert.ok(Object.entries(await db()).some(([k,x])=>k.startsWith('inleg/')&&x.c===4000&&x.datum==='2026-11-30'));
assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errs,[]);await b.close();console.log('samenleven ok');
