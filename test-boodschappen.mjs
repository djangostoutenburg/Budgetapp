// Boodschappen: zoeken met prijzen, aantallen, lijsten bewaren en het weekoverzicht. De prijzen in deze test zijn verzonnen.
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
await p.addInitScript(()=>window.proefprijzen={op:'2026-12-20',w:{ah:[['AH Halfvolle melk','1 l',119],['Verse melk','1,5 l',165],['Melkchocolade','100 g',50],['Crème fraîche','200 ml',150]],jumbo:[['Jumbo Halfvolle melk','1 l',115],['<img src=x>','1 st',100]],onbekend:[['Melk raar','1 l',1]]}});
const zaai=async l=>{await p.evaluate(l=>{const a=JSON.parse(localStorage.huishoudboekje);for(const[k,d]of l)a[k]=d;localStorage.huishoudboekje=JSON.stringify(a);location.hash=''},l);await p.reload();await dicht('#inlog')};
await tijd(2027,0,6);await p.goto(url);await p.fill('#inaam','Sam');await p.click('#fIn .vol');await dicht('#inlog'); // woensdag 6 januari 2027
await cat('uit','Boodschappen','400');await p.click('#menu [data-ga=lijst]');
// zoeken: over winkels heen, op prijs, met accenten en per winkel
await p.fill('#lwat','melk half');await has('#lres','Jumbo Halfvolle melk');const r=await p.locator('#lres .rij').allInnerTexts();assert.equal(r.length,2);assert.ok(r[0].includes('Jumbo')&&r[0].includes('per liter'),r[0]);await shot('b1');
await p.selectOption('#lwinkel','ah');await has('#lres','AH Halfvolle');assert.equal(await p.locator('#lres .rij').count(),1);await p.fill('#lwat','creme');await has('#lres','€ 7,50 per liter');await p.fill('#lwat','melk');let t=await p.locator('#lres .rij').allInnerTexts();assert.deepEqual(t.map(x=>x.split('\n')[0]),['AH Halfvolle melk','Verse melk','Melkchocolade']); // hele woorden eerst
await p.selectOption('#lsort','e');t=await p.locator('#lres .rij').allInnerTexts();assert.ok(t[0].startsWith('Verse melk')); // per liter goedkoper
await p.selectOption('#lwinkel','aldi');await has('#lres','Van Aldi zijn geen prijzen bekend');await p.selectOption('#lwinkel','ah');
await p.locator('#lres .rij',{hasText:'Halfvolle'}).click();await has('#inhoud','ongeveer € 1,19');assert.ok(!await p.isVisible('#lres'));await p.fill('#lwat','halfvolle');await p.locator('#lres .rij').first().click();await has('#inhoud','2 × AH Halfvolle melk');await has('#inhoud','€ 2,38');
await p.selectOption('#lwinkel','');await p.fill('#lwat','img');await has('#lres','<img src=x>');await p.locator('#lres .rij').first().click();await has('#inhoud','Jumbo € 1');
// zelf typen, met eigen prijs en aantal; volgende keer weet hij die nog
await p.fill('#lwat','Bakkersbrood');await p.press('#lwat','Enter');await has('#inhoud','1 product heeft nog geen prijs');await p.locator('[data-lo]',{hasText:'Bakkersbrood'}).click();await p.fill('#bprijs','x');await p.click('#fBood .vol');await has('#eBood','prijs klopt niet');await p.fill('#bprijs','2,50');await p.click('#bplus');await p.selectOption('#bwinkel','ah');await p.click('#fBood .vol');await dicht('#dBood');await has('#inhoud','ongeveer € 8,38');await shot('b2');
// bewaren
await p.click('[data-lbewaar]');await p.click('#fLbewaar .vol');await has('#eLbewaar','Geef de lijst een naam');await p.fill('#lbnaam','Week');await p.click('#fLbewaar .vol');await dicht('#dLbewaar');
// afrekenen bij een winkel: totaal, winkel en categorie staan klaar
for(const n of['Halfvolle','Bakkersbrood'])await p.locator('#inhoud .taak',{hasText:n}).locator('.vink').click();await p.click('#plus');assert.equal(await p.inputValue('#bedrag'),'7,38');assert.equal(await p.inputValue('#wat'),'Albert Heijn');assert.ok(await p.locator('#chips label',{hasText:'Boodschappen'}).locator('input').isChecked());await p.click('#fPost .vol');await dicht('#dPost');await has('#inhoud','Uitgegeven deze week');await has('#inhoud','€ 7,38');
await p.waitForFunction(()=>Object.keys(JSON.parse(localStorage.huishoudboekje)).filter(k=>k.startsWith('huis/pr-')).length===2);
await p.fill('#lwat','bakker');await has('#lres','eerder gekocht');await p.fill('#lwat','bakkersbrood');await p.press('#lwat','Enter');await has('#inhoud','€ 2,50');
// bewaarde lijst terugzetten: wat er al op staat komt niet dubbel
await p.click('[data-ga=lijsten]');await has('#inhoud','3 producten, ongeveer € 8,38');await shot('b3');await p.click('[data-lbop]');await has('#titel','Boodschappen');assert.equal(await telt('huis/bs-'),3);
await p.click('.terug');if(!await p.isVisible('#lijst'))await ga2();async function ga2(){await p.evaluate(()=>location.hash='')}
// per week, ook over de jaarwisseling; een vaste post en een uitgave zonder lijst tellen mee
const pot=Object.keys(await db()).find(k=>k.startsWith('potjes/')).slice(7),post=(id,c,datum,wat,x={})=>['posten/'+id,{soort:'uit',c,wat,pot,datum,y:+datum.slice(0,4),t:1,...x}];
await zaai([post('a',5000,'2026-12-30','JUMBO 123 UTRECHT'),post('b',3000,'2026-12-28','Lidl'),post('c',4000,'2026-12-22','Markt'),post('d',9999,'2027-01-05','Schoenen',{pot:''}),post('e',777,'2027-01-08','Later')]);
await has('#menu','Deze week uitgegeven € 7,38');await p.click('#menu [data-ga=weken]');await has('#inhoud','Gemiddeld per week € 60');await has('#inhoud','Vorige week € 80');
assert.deepEqual((await p.locator('.jr.wk b').allInnerTexts()).slice(0,4).map(t=>t.replace(/\s/g,'')),['€7,38','€80','€40','€0']);await has('#inhoud','Jumbo');await has('#inhoud','Overig');
await p.locator('.jr.wk').nth(1).click();await has('.weekin','JUMBO 123');await p.click('.acties [data-boodinst]');await p.fill('#biweek','50');await p.click('#fBinst .vol');await dicht('#dBinst');await has('#inhoud','€ 7,38 van € 50');await shot('b4');
assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errs,[]);await b.close();console.log('boodschappen ok');
