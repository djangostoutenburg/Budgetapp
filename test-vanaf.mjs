// Vanaf welke maand iets geldt: ingevuld in februari, maar had al in januari moeten beginnen.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const shots=process.env.SHOTS,b=await chromium.launch(),errs=[],c=await b.newContext({viewport:{width:390,height:844},locale:'nl-NL',reducedMotion:'reduce'}),p=await c.newPage();
c.setDefaultTimeout(5000);p.on('pageerror',e=>errs.push(e.message));if(!shots)await p.route('https://fonts.g*/**',r=>r.abort());
await p.clock.setFixedTime(new Date(2026,11,23,12));await p.goto(new URL('public/index.html',import.meta.url).href);
const dicht=d=>p.waitForSelector(d,{state:'hidden'}),kies=(n,v)=>p.locator(`label:has([name=${n}][value="${v}"])`).click();
const has=async(s,t)=>assert.ok((await p.innerText(s)).replace(/\s+/g,' ').includes(t),`${s} mist "${t}": ${await p.innerText(s)}`);
const db=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('huishoudboekje')));
const van=async naam=>{const d=await db(),k=Object.keys(d).find(k=>k.startsWith('potjes/')&&d[k].naam===naam),id=k.slice(7),f=s=>Object.entries(d).filter(([k,v])=>k.startsWith(s)&&v.pot===id).map(([,v])=>v);
  return{van:d[k].van,vast:f('vast/').sort((a,b)=>a.start.localeCompare(b.start)),bud:f('budgets/').sort((a,b)=>a.m.localeCompare(b.m)).map(x=>[x.m,x.inv/100,!!x.x])}};
const naar=async n=>{for(let i=0;i<Math.abs(n);i++)await p.locator('.maand:visible [data-stap="'+Math.sign(n)+'"]').click()};
const bewaar=async()=>{await p.click('#fPot .vol');await dicht('#dPot')},wijzig=async n=>{await p.locator('#lijst .strook',{hasText:n}).click();await p.click('[data-potwijzig]')};
await p.fill('#inaam','Sam');await p.click('#fIn .vol');await dicht('#inlog');
const nieuw=async(naam,bedrag)=>{await p.locator('#lijst [data-nieuw=uit]').click();await p.fill('#pnaam',naam);await p.fill('#pbudget',bedrag)};

// het geval van de gebruiker: aangemaakt in februari, achteraf vanaf januari
await naar(2);await nieuw('Sport','40');assert.equal(await p.inputValue('#geldt'),'2027-01');await has('#pmndtip','Begint in januari 2027 en komt elke maand terug');await p.selectOption('#geldt','2027-02');await p.selectOption('#pdag','5');await bewaar();let v=await van('Sport');assert.deepEqual([v.van,v.vast[0].start],['2027-02','2027-02-05']);
await wijzig('Sport');assert.equal(await p.inputValue('#geldt'),'2027-02');await p.selectOption('#geldt','2027-01');if(shots){await p.locator('#lgeldt').scrollIntoViewIfNeeded();await p.screenshot({path:shots+'/vanaf1.png'})}await bewaar();
v=await van('Sport');assert.deepEqual([v.van,v.vast.length,v.vast[0].start,v.bud],['2027-01',1,'2027-01-05',[['2027-01',40,false]]]);
await p.click('.terug');await naar(-1);await has('#lijst','Sport');await has('#kop','januari');await naar(-1);assert.ok(!(await p.innerText('#lijst')).includes('Sport')); // december niet

// maanden aantikken in februari: januari doet meteen mee
await naar(2);await nieuw('Verzekering','300');await p.selectOption('#geldt','2027-02');await p.click('#pmndal');for(const i of [2,1,9])await p.setChecked('#pmnd'+i,true);await has('#pmndtip','Begint in januari 2027 en komt elk jaar terug in jan, feb en sep');if(shots){await p.locator('#lpmnd').scrollIntoViewIfNeeded();await p.screenshot({path:shots+'/vanaf2.png'})}assert.equal(await p.inputValue('#geldt'),'2027-01');await p.selectOption('#pdag','15');await bewaar();
v=await van('Verzekering');assert.deepEqual([v.van,v.vast[0].start,v.vast[0].mnd],['2027-01','2027-01-15',[1,2,9]]);
// in december januari aantikken zet niets in het verleden
await naar(-2);await nieuw('Belasting','90');await p.click('#pmndal');await p.setChecked('#pmnd1',true);await has('#pmndtip','Begint in januari 2027');assert.equal(await p.inputValue('#geldt'),'2026-12');await p.click('#fPot [data-dicht]');
// hetzelfde bij los bijschrijven
await naar(2);await p.click('#plus');await p.fill('#bedrag','60');await p.fill('#wat','Waterschap');await kies('per','maand');assert.equal(await p.inputValue('#datum'),'2027-01-01');await p.click('#mndal');await p.setChecked('#mnd1',true);await p.setChecked('#mnd2',true);if(shots){await p.locator('#lmnd').scrollIntoViewIfNeeded();await p.screenshot({path:shots+'/vanaf3.png'})}await p.click('#fPost .vol');await dicht('#dPost');
const w=Object.values(await db()).find(x=>x.wat==='Waterschap');assert.deepEqual([w.start,w.mnd],['2027-01-01',[1,2]]);

// bedrag per maand zonder dag: vanaf een latere maand laat eerdere met rust, en terug naar eerder vervangt
await has('#kop','januari');await nieuw('Eten','400');await bewaar();
await naar(2);await wijzig('Eten');await p.fill('#pbudget','450');await bewaar();assert.deepEqual((await van('Eten')).bud,[['2027-01',400,false],['2027-03',450,false]]);
await p.click('[data-potwijzig]');await p.fill('#pbudget','500');await p.selectOption('#geldt','2027-02');await bewaar();assert.deepEqual((await van('Eten')).bud,[['2027-01',400,false],['2027-02',500,false]]);
await p.click('[data-potwijzig]');await p.fill('#pbudget','700');await p.selectOption('#geldt','x');await bewaar();assert.deepEqual((await van('Eten')).bud.at(-1),['2027-03',700,true]);await p.click('.terug');
// na een wijziging in maart toch vanaf januari: geen dubbele betalingen
await wijzig('Sport');await p.fill('#pbudget','45');await bewaar();assert.equal((await van('Sport')).vast.length,2);
await p.click('[data-potwijzig]');await p.selectOption('#geldt','2027-01');await p.selectOption('#pdag','6');await bewaar();v=await van('Sport');assert.deepEqual([v.vast.map(x=>[x.start,x.c]),v.bud],[[['2027-01-06',4500]],[['2027-01',45,false]]]);await p.click('.terug');
// een maand uitvinken bij iets bestaands verschuift het begin niet
await wijzig('Sport');await p.setChecked('#pmnd7',false);assert.equal(await p.inputValue('#geldt'),'2027-03');await p.click('#fPot [data-dicht]');await p.click('.terug');
// zelf gekozen datum blijft staan
await p.click('#plus');await p.fill('#datum','2027-03-20');await kies('per','maand');assert.equal(await p.inputValue('#datum'),'2027-03-20');await p.click('#fPost [data-dicht]');
// nieuwe categorie die later begint: de app springt naar die maand
await nieuw('Vakantie','800');await p.selectOption('#geldt','2027-06');await bewaar();await has('#kop','juni');await has('#lijst','Vakantie');
assert.deepEqual(errs,[]);await b.close();console.log('vanaf ok');
