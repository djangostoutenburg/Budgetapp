// Vaste betaaldag, zelf gekozen maanden en de vooruitblik.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const shots=process.env.SHOTS,b=await chromium.launch(),errs=[],c=await b.newContext({viewport:{width:390,height:844},locale:'nl-NL',reducedMotion:'reduce'}),p=await c.newPage();
c.setDefaultTimeout(5000);p.on('pageerror',e=>errs.push(e.message));if(!shots)await p.route('https://fonts.g*/**',r=>r.abort());
await p.clock.setFixedTime(new Date(2026,11,10,12));await p.goto(new URL('public/index.html',import.meta.url).href);
const dicht=d=>p.waitForSelector(d,{state:'hidden'}),kies=(n,v)=>p.locator(`label:has([name=${n}][value="${v}"])`).click(),zet=async(n,l)=>{for(const[i,v]of l)await p.setChecked('#'+n+i,v)};
const has=async(s,t)=>assert.ok((await p.innerText(s)).replace(/\s+/g,' ').includes(t),`${s} mist "${t}": ${await p.innerText(s)}`),shot=(n,o)=>shots&&p.screenshot({path:`${shots}/${n}.png`,...o});
const db=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('huishoudboekje'))),vast=async pot=>{const d=await db(),id=Object.keys(d).find(k=>k.startsWith('potjes/')&&d[k].naam===pot)?.slice(7);return Object.entries(d).filter(([k,v])=>k.startsWith('vast/')&&v.pot===id).map(([,v])=>v).sort((a,b)=>a.start.localeCompare(b.start))};
const cat=async(soort,naam,bedrag,{dag,mnd}={})=>{await p.locator(`#lijst [data-nieuw=${soort}]`).click();await p.fill('#pnaam',naam);await p.fill('#pbudget',bedrag);
  if(mnd){await p.click('#pmndal');await zet('pmnd',mnd.map(i=>[i,true]));if(shots)await shot('vooruit1')}
  if(dag)await p.selectOption('#pdag',String(dag));await p.click('#fPot .vol');await dicht('#dPot')};
await p.fill('#inaam','Sam');await p.click('#fIn .vol');await dicht('#inlog');

await cat('in','Salaris','3000',{dag:25});await cat('uit','Huur','1000',{dag:1});await cat('uit','Boodschappen','500');
await cat('uit','Verzekering','300',{dag:15,mnd:[1,5,9]});
assert.deepEqual((await vast('Huur')).map(v=>[v.start,v.dag,v.soort]),[['2026-12-01',1,'uit']]);
assert.deepEqual((await vast('Verzekering')).map(v=>[v.start,v.dag,v.per,v.mnd]),[['2027-01-15',15,'kies',[1,5,9]]]);
await has('#lijst','niet deze maand');
// los bijschrijven in gekozen maanden, en eentje vooruit in het volgende jaar
await p.click('#plus');await p.fill('#bedrag','90');await p.fill('#wat','Waterschap');await kies('per','maand');assert.ok(await p.isChecked('#mnd12'));
await has('#mndtip','Begint in december 2026 en komt elke maand terug');await p.click('#mndal');await has('#mndtip','Vink aan');await p.click('#fPost .vol');await has('#ePost','minstens één maand');
await zet('mnd',[[2,true],[8,true]]);await has('#omreken','€ 15 per maand');await p.selectOption('#dagin','31');if(shots)await shot('vooruit2');await p.click('#fPost .vol');await dicht('#dPost');
await has('#kop','februari');const ws=Object.values(await db()).find(v=>v.wat==='Waterschap');assert.deepEqual([ws.start,ws.dag,ws.mnd],['2027-02-28',31,[2,8]]);
await p.click('#plus');await p.fill('#bedrag','200');await p.fill('#wat','Uitje');await p.fill('#datum','2027-03-05');await p.click('#fPost .vol');await dicht('#dPost');

// vooruitblik vanaf december: 3000 - 1000 - 500 = 1500
const naar=async n=>{for(let i=0;i<Math.abs(n);i++)await p.locator('#kop [data-stap="'+Math.sign(n)+'"]').click()};
await naar(-3);await has('#kop','december');await has('#menu','Verwachte kosten € 1.500');await has('#menu','Je houdt over € 1.500');
await p.click('#menu [data-ga=vooruit]');await has('#inhoud','Al uitgegeven € 1.000');await has('#inhoud','Nog open in budgetten € 500');await shot('vooruit3');await shot('vooruit4',{fullPage:false});
const rijen=async()=>(await p.locator('#inhoud .jr b').allInnerTexts()).map(t=>+t.replace(/[^\d-−]/g,''));
//                                 dec  jan  feb  mrt  apr  mei  jun  jul  aug  sep  okt  nov
assert.deepEqual(await rijen(),[1500,1200,1410,1300,1500,1200,1500,1500,1410,1200,1500,1500]); // maart: het uitje uit het volgende jaar telt mee
await has('#inhoud','over € 16.720');assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
await p.evaluate(()=>{document.querySelector('#app').scrollTop=9999;document.querySelector('#scherm').scrollTop=9999});await shot('vooruit4');
// januari: verzekering staat met datum bij nog te betalen
await p.locator('#smaand [data-stap="1"]').click();await has('#inhoud','Nog te betalen € 1.300');await has('#inhoud','vr 15 jan');await has('#inhoud','Je houdt over € 1.200');
// uitgave al betaald telt niet dubbel met het budget; te veel uitgeven telt wel
await p.locator('#smaand [data-stap="-1"]').click();await p.click('.terug');await p.click('#plus');await p.fill('#bedrag','620');await p.locator('#chips label',{hasText:'Boodschappen'}).click();await p.click('#fPost .vol');await dicht('#dPost');await has('#menu','Verwachte kosten € 1.620');
// vaste posten: gemiddelde per maand (1000 + 300*3/12 + 90*2/12) en in gewone taal
await naar(2);await p.click('#menu [data-ga=vast]');await has('#inhoud','in jan, mei en sep');await has('#inhoud','€ 1.090 per maand');await p.click('.terug');
// maanden wijzigen in de categorie, vanaf januari
await naar(-1);await p.locator('#lijst .strook',{hasText:'Verzekering'}).click();await p.click('[data-potwijzig]');assert.ok(await p.isChecked('#pmnd5')&&!await p.isChecked('#pmnd12'));await zet('pmnd',[[5,false],[6,true]]);await p.click('#fPot .vol');await dicht('#dPot');
assert.deepEqual((await vast('Verzekering')).map(v=>[v.start,v.mnd]),[['2027-01-15',[1,6,9]]]);
// terug naar elke maand: geen gekozen maanden meer
await p.click('[data-potwijzig]');await p.click('#pmndal');await p.click('#fPot .vol');await dicht('#dPot');const nv=await vast('Verzekering');assert.deepEqual([nv.length,nv[0].per,'mnd'in nv[0]],[1,'maand',false]);
// taken houden hun eigen keuzes
await p.click('.terug');await p.click('#menu [data-ga=taken]');await p.click('#plus');assert.equal(await p.locator('[name=tper][value=kies]').count(),0);
assert.deepEqual(errs,[]);await b.close();console.log('vooruit ok');
