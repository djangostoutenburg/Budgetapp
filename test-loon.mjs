// De vaste dag waarop je salaris komt: via de categorie en via het bijschrijven.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const shots=process.env.SHOTS,b=await chromium.launch(),errs=[];
async function nieuw(){
  const c=await b.newContext({viewport:{width:390,height:844},locale:'nl-NL',reducedMotion:'reduce'}),p=await c.newPage();c.setDefaultTimeout(5000);p.on('pageerror',e=>errs.push(e.message));
  if(!shots)await p.route('https://fonts.g*/**',r=>r.abort());await p.clock.setFixedTime(new Date(2026,11,23,12));
  await p.goto(new URL('public/index.html',import.meta.url).href);await p.fill('#inaam','Sam');await p.click('#fIn .vol');await dicht(p,'#inlog');return p;
}
const dicht=(p,d)=>p.waitForSelector(d,{state:'hidden'}),kies=(p,n,v)=>p.locator(`label:has([name=${n}][value="${v}"])`).click();
const db=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('huishoudboekje')||'{}')),vast=async p=>Object.entries(await db(p)).filter(([k])=>k.startsWith('vast/')).map(([,v])=>v).sort((a,b)=>a.start.localeCompare(b.start));
const has=async(p,s,t)=>assert.ok((await p.innerText(s)).replace(/\s+/g,' ').includes(t),`${s} mist "${t}": ${await p.innerText(s)}`);
const bewaar=async p=>{await p.click('#fPot .vol');await dicht(p,'#dPot')},wijzig=async p=>{if(!await p.isVisible('.terug'))await p.locator('#lijst .strook',{hasText:'Salaris'}).click();await p.click('[data-potwijzig]')};
const maand=p=>p.evaluate(()=>document.querySelector('#kop').innerText);

const p=await nieuw();await p.locator('#lijst [data-nieuw=uit]').click();assert.ok(!await p.isVisible('#lpdag'));await p.click('#fPot [data-dicht]'); // niet bij uitgaven
await p.locator('#lijst [data-nieuw=in]').click();await p.fill('#pnaam','Salaris');await p.selectOption('#pdag','25');
await p.click('#fPot .vol');await has(p,'#ePot','hoeveel je krijgt');await p.fill('#pbudget','2500');if(shots)await p.screenshot({path:shots+'/loon1.png'});
await kies(p,'pper','week');assert.ok(!await p.isVisible('#lpdag'));await kies(p,'pper','maand');await bewaar(p);
let v=await vast(p);assert.equal(v.length,1);assert.deepEqual([v[0].start,v[0].dag,v[0].c,v[0].soort],['2026-12-25',25,250000,'in']);await has(p,'#lijst','komt vr 25 dec');if(shots)await p.screenshot({path:shots+'/loon2.png'});
// openen zonder iets te wijzigen verandert niets
await wijzig(p);assert.equal(await p.inputValue('#pdag'),'25');await bewaar(p);assert.deepEqual(await vast(p),v);
// andere dag: zelfde maand schuift mee, geen dubbele
await wijzig(p);await p.selectOption('#pdag','31');await bewaar(p);v=await vast(p);assert.equal(v.length,1);assert.deepEqual([v[0].start,v[0].dag],['2026-12-31',31]);
// volgende maanden: opslag en andere dag vanaf februari, december en januari blijven
await p.click('.terug');for(let i=0;i<2;i++)await p.locator('#kop button').last().click();
await wijzig(p);await p.fill('#pbudget','2700');await p.selectOption('#pdag','30');await bewaar(p);
v=await vast(p);assert.deepEqual(v.map(x=>[x.start,x.eind,x.dag,x.c]),[['2026-12-31','2027-01-31',31,250000],['2027-02-28',undefined,30,270000]]);
await has(p,'#inhoud','28 feb'); // korte maand
// geen vaste dag meer
await wijzig(p);await p.selectOption('#pdag','');await bewaar(p);v=await vast(p);assert.equal(v.length,1);assert.equal(v[0].eind,'2027-01-31');

// deze maand al ontvangen: dan pas vanaf de volgende
const q=await nieuw();await q.locator('#lijst [data-nieuw=in]').click();await q.fill('#pnaam','Salaris');await q.fill('#pbudget','2000');await bewaar(q);
await q.click('#plus');await kies(q,'soort','in');await q.fill('#bedrag','2000');await q.locator('#chips label',{hasText:'Salaris'}).click();assert.ok(!await q.isVisible('#ldag'));await q.click('#fPost .vol');await dicht(q,'#dPost');
await wijzig(q);await q.selectOption('#pdag','20');await bewaar(q);assert.equal((await vast(q))[0].start,'2027-01-20');
// categorie weg: inkomen stopt mee, en ongedaan maken herstelt beide
await wijzig(q);await q.click('#potweg');await dicht(q,'#dPot');assert.equal((await vast(q)).length,0);await q.click('#toast button');assert.equal((await vast(q)).length,1);

// bij het bijschrijven
const r=await nieuw();await r.click('#plus');await kies(r,'soort','in');await r.fill('#bedrag','1800');await r.fill('#wat','Loon');await kies(r,'per','maand');
assert.equal(await r.inputValue('#dagin'),'23');await r.selectOption('#dagin','31');assert.equal(await r.inputValue('#datum'),'2026-12-31');await r.selectOption('#dagin','24');assert.equal(await r.inputValue('#datum'),'2026-12-24');
await r.fill('#datum','2027-02-28');assert.equal(await r.inputValue('#dagin'),'28');await r.selectOption('#dagin','31');assert.equal(await r.inputValue('#datum'),'2027-02-28');if(shots)await r.screenshot({path:shots+'/loon3.png'});
await r.click('#fPost .vol');await dicht(r,'#dPost');assert.deepEqual((await vast(r)).map(x=>[x.start,x.dag]),[['2027-02-28',31]]);
await r.click('#plus');await kies(r,'per','maand');assert.ok(!await r.isVisible('#ldag'));
assert.deepEqual(errs,[]);await b.close();console.log('loon ok');
