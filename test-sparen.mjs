// Vaste inleg per maand op een spaardoel, en hoe die meetelt.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const shots=process.env.SHOTS,b=await chromium.launch(),errs=[],c=await b.newContext({viewport:{width:390,height:844},locale:'nl-NL',reducedMotion:'reduce'}),p=await c.newPage();
c.setDefaultTimeout(5000);p.on('pageerror',e=>{errs.push(e.message);console.log(e.stack)});if(!shots)await p.route('https://fonts.g*/**',r=>r.abort());
const tijd=(...d)=>p.clock.setFixedTime(new Date(...d,12)),url=new URL('public/index.html',import.meta.url).href;await tijd(2026,11,10);await p.goto(url);
const dicht=d=>p.waitForSelector(d,{state:'hidden'}),has=async(s,t)=>assert.ok((await p.innerText(s)).replace(/\s+/g,' ').includes(t),`${s} mist "${t}": ${await p.innerText(s)}`);
const db=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('huishoudboekje'))),plan=async()=>Object.entries(await db()).filter(([k,v])=>k.startsWith('inleg/')&&v.per).map(([,v])=>v).sort((a,b)=>a.start.localeCompare(b.start));
const bewaar=async()=>{await p.click('#fDoel .vol');await dicht('#dDoel')},wijzig=()=>p.click('.acties [data-doelwijzig]'),shot=n=>shots&&p.screenshot({path:`${shots}/${n}.png`});
await p.fill('#inaam','Sam');await p.click('#fIn .vol');await dicht('#inlog');
await p.locator('#lijst [data-nieuw=in]').click();await p.fill('#pnaam','Salaris');await p.fill('#pbudget','3000');await p.click('#fPot .vol');await dicht('#dPot');
await p.locator('#lijst [data-nieuw=uit]').click();await p.fill('#pnaam','Eten');await p.fill('#pbudget','500');await p.click('#fPot .vol');await dicht('#dPot');

await p.click('#menu [data-ga=sparen]');await p.click('#plus');assert.ok(!await p.isVisible('#splan'));await p.fill('#dnaam','Vakantie');await p.fill('#dbedrag','1000');
await p.fill('#sbedrag','abc');await p.click('#fDoel .vol');await has('#eDoel','klopt niet');
await p.fill('#sbedrag','200');assert.equal(await p.inputValue('#svan'),'2027-01'); // de 1e is al geweest
await p.selectOption('#sdag','25');assert.equal(await p.inputValue('#svan'),'2026-12');await has('#smndtip','Begint in december 2026 en komt elke maand terug');
await p.click('#smndal');await p.click('#fDoel .vol');await has('#eDoel','minstens één maand');await p.click('#smndal');await p.locator('#sbedrag').scrollIntoViewIfNeeded();await shot('spaar1');await bewaar();
let v=await plan();assert.deepEqual(v.map(x=>[x.start,x.dag,x.c,x.per,x.eind]),[['2026-12-25',25,20000,'maand','2027-04-25']]); // 5 x 200, dan klaar
await has('#inhoud','Zo ben je er in april 2027');await has('#inhoud','komt vr 25 dec');await has('#inhoud','Nog € 1.000 te gaan');await shot('spaar2');
// telt mee: 3000 - 200 en in de vooruitblik 3000 - 500 - 200, tot het doel gehaald is
await p.click('.terug');await p.click('.terug').catch(()=>{});await has('#kop','€ 2.800');await has('#menu','Je houdt over € 2.300');
await p.click('#menu [data-ga=vooruit]');await has('#inhoud','Sparen en potjes € 200');await has('#inhoud','Vakantie');
const rijen=async()=>(await p.locator('#inhoud .jr b').allInnerTexts()).map(t=>+t.replace(/[^\d]/g,''));
assert.deepEqual(await rijen(),[2300,2300,2300,2300,2300,2500,2500,2500,2500,2500,2500,2500]);await shot('spaar3');
// losse inleg: eerder klaar, en weer terug als je hem weghaalt
const open=async()=>{await p.click('.terug');if(!await p.isVisible('[data-ga^=doel-]'))await p.click('#menu [data-ga=sparen]');await p.locator('#inhoud [data-ga^=doel-]').first().click()};
await open();await p.click('#plus');await p.fill('#ibedrag','400');await p.click('#fInleg .vol');await dicht('#dInleg');assert.equal((await plan())[0].eind,'2027-02-25');
await p.locator('[data-ink]').click();await p.click('#inlegweg');await dicht('#dInleg');assert.equal((await plan())[0].eind,'2027-04-25');
await p.click('#toast button');assert.equal((await plan())[0].eind,'2027-02-25');
// ongewijzigd opslaan verandert niets
v=await plan();await wijzig();await bewaar();assert.deepEqual(await plan(),v);

// tijd verstrijkt: wat geweest is, staat er als gespaard
await tijd(2027,0,26);await p.goto(url);await dicht('#inlog');await p.click('#menu [data-ga=sparen]');await p.locator('[data-ga^=doel-]').click();await has('#inhoud','€ 800');assert.equal(await p.locator('.rij[data-doelwijzig]:has-text("Vaste inleg")').count(),3);
// ander bedrag en gekozen maanden vanaf februari: januari en december blijven staan
await wijzig();await p.fill('#dbedrag','1500');await p.fill('#sbedrag','100');await p.click('#smndal');for(const i of [3,6,9])await p.setChecked('#smnd'+i,true);await p.selectOption('#svan','2027-02');await bewaar();
v=await plan();assert.deepEqual(v.map(x=>[x.start,x.c,x.eind,x.mnd]),[['2026-12-25',20000,'2027-01-31',undefined],['2027-03-25',10000,'2029-03-25',[3,6,9]]]);await has('#inhoud','€ 800');await has('#inhoud','in mrt, jun en sep'); // nog 700 = 7 keer
// streefdatum die niet gehaald wordt
await wijzig();await p.fill('#ddatum','2027-08-01');await bewaar();await has('#inhoud','Voor augustus 2027 is € 100 per maand nodig');
// vaste inleg uitzetten: geschiedenis blijft
await wijzig();await p.fill('#sbedrag','');await bewaar();v=await plan();assert.equal(v.length,1);await has('#inhoud','€ 800');await has('#inhoud','Instellen');
// doel verwijderen neemt alles mee
await wijzig();await p.click('#doelweg');await dicht('#dDoel');assert.ok(!Object.keys(await db()).some(k=>/^(inleg|doelen)\//.test(k)));
assert.deepEqual(errs,[]);await b.close();console.log('sparen ok');
