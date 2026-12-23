// Potjes en spaardoelen die per dag, per week of per 2 weken vanzelf worden aangevuld.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const shots=process.env.SHOTS,b=await chromium.launch(),errs=[],c=await b.newContext({viewport:{width:390,height:844},locale:'nl-NL',reducedMotion:'reduce'}),p=await c.newPage();
c.setDefaultTimeout(5000);p.on('pageerror',e=>{errs.push(e.message);console.log(e.stack)});if(!shots)await p.route('https://fonts.g*/**',r=>r.abort());
const url=new URL('public/index.html',import.meta.url).href,tijd=(...d)=>p.clock.setFixedTime(new Date(...d,12));await tijd(2026,11,10);await p.goto(url); // donderdag
const dicht=d=>p.waitForSelector(d,{state:'hidden'}),has=async(s,t)=>assert.ok((await p.innerText(s)).replace(/\s+/g,' ').includes(t),`${s} mist "${t}": ${await p.innerText(s)}`),shot=n=>shots&&p.screenshot({path:`${shots}/${n}.png`});
const plan=async naam=>{const d=await p.evaluate(()=>JSON.parse(localStorage.getItem('huishoudboekje'))),id=Object.keys(d).find(k=>k.startsWith('doelen/')&&d[k].naam===naam).slice(7);return Object.entries(d).filter(([k,v])=>k.startsWith('inleg/')&&v.per&&v.doel===id).map(([,v])=>v).sort((a,b)=>a.start.localeCompare(b.start)).map(v=>[v.per,v.c/100,v.start,v.eind||''])};
const per=v=>p.locator(`label:has([name=sper][value="${v}"])`).click(),bewaar=async()=>{await p.click('#fDoel .vol');await dicht('#dDoel')},wijzig=()=>p.click('.acties [data-doelwijzig]');
await p.fill('#inaam','Sam');await p.click('#fIn .vol');await dicht('#inlog');
await p.locator('#lijst [data-nieuw=in]').click();await p.fill('#pnaam','Salaris');await p.fill('#pbudget','2000');await p.click('#fPot .vol');await dicht('#dPot');
await p.click('#menu [data-ga=potjes]');

// per week, op vrijdag: 11, 18 en 25 december
await p.click('#plus');await p.fill('#dnaam','Boodschappen');await p.fill('#sbedrag','50');assert.ok(await p.isVisible('#lsmnd')&&!await p.isVisible('#lsdatum'));
await per('week');assert.ok(!await p.isVisible('#lsmnd')&&!await p.isVisible('#lsdag')&&!await p.isVisible('#lsvan'));await has('#somreken','€ 216,67 per maand');
await p.fill('#sdatum','');await p.click('#fDoel .vol');await has('#eDoel','Kies een datum');await p.fill('#sdatum','2026-12-11');await has('#sdtip','Elke week op vrijdag, vanaf 11 december');await p.locator('#sbedrag').scrollIntoViewIfNeeded();await shot('week1');await bewaar();
assert.deepEqual(await plan('Boodschappen'),[['week',50,'2026-12-11','']]);await has('#inhoud','elke week, komt morgen');await p.click('.terug');if(!await p.isVisible('.potten'))await p.click('#menu [data-ga=potjes]');
await has('#inhoud','€ 50 per week erbij');await has('#inhoud','€ 1.850'); // 2000 - 3 x 50
// per dag, vanaf vandaag: 22 keer in december
await p.click('#plus');await p.fill('#dnaam','Lunch');await p.fill('#sbedrag','5');await per('dag');await has('#sdtip','Elke dag, vanaf 10 december');await bewaar();await has('#inhoud','€ 5');await p.click('.terug');if(!await p.isVisible('.potten'))await p.click('#menu [data-ga=potjes]');await has('#inhoud','€ 1.740');await shot('week2');
await p.click('.terug');await has('#kop','€ 1.740');

// een week later: alles is vanzelf bijgekomen
await tijd(2026,11,19);await p.goto(url);await dicht('#inlog');await p.locator('.potrij button',{hasText:'Boodschappen'}).click();await has('#inhoud','€ 100');await has('#inhoud','18 december 2026');
await p.click('.terug');await p.locator('.potrij button',{hasText:'Lunch'}).click();await has('#inhoud','10 keer € 5');await has('#inhoud','€ 50');await shot('week3'); // dagen bij elkaar
// ongewijzigd opslaan doet niets; ander bedrag geldt vanaf de volgende keer
const v=await plan('Lunch');await wijzig();await bewaar();assert.deepEqual(await plan('Lunch'),v);
await p.click('.terug');await p.locator('.potrij button',{hasText:'Boodschappen'}).click();await wijzig();assert.equal(await p.inputValue('#sdatum'),'2026-12-25');await p.fill('#sbedrag','60');await bewaar();assert.deepEqual(await plan('Boodschappen'),[['week',50,'2026-12-11','2026-12-24'],['week',60,'2026-12-25','']]);await has('#inhoud','€ 100');
// van week naar maand: wat erin zit blijft; de 1e is geweest, dus vanaf januari
await wijzig();await per('maand');assert.equal(await p.inputValue('#svan'),'2027-01');await bewaar();let w=await plan('Boodschappen');assert.deepEqual(w.at(-1),['maand',60,'2027-01-01','']);assert.equal(w[0][3],'2026-12-24');await has('#inhoud','€ 100');
// en van maand naar per 2 weken
await wijzig();await per('2week');await p.fill('#sdatum','2026-12-21');await bewaar();w=await plan('Boodschappen');assert.deepEqual(w.at(-1),['2week',60,'2026-12-21','']);assert.equal(w[0][3],'2026-12-20');assert.equal(w.length,2);await has('#inhoud','elke 2 weken');

// spaardoel per week: stopt als het gehaald is
await p.click('.terug');await p.click('#menu [data-ga=sparen]');await p.click('#plus');await p.fill('#dnaam','Fiets');await p.fill('#dbedrag','100');await p.fill('#sbedrag','25');await per('week');await p.fill('#sdatum','2026-12-20');await bewaar();
assert.deepEqual(await plan('Fiets'),[['week',25,'2026-12-20','2027-01-10']]);await has('#inhoud','Zo ben je er in januari 2027');await p.click('.terug');if(!await p.isVisible('#inhoud [data-doel]'))await p.click('#menu [data-ga=sparen]');await has('#inhoud','€ 25 per week');
assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errs,[]);await b.close();console.log('perweek ok');
