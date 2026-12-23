// Doorloopt de app in een echte browser, met de lokale opslag.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const shots=process.env.SHOTS;
const b=await chromium.launch(), c=await b.newContext({viewport:{width:390,height:844},locale:'nl-NL'}), p=await c.newPage();await p.emulateMedia({reducedMotion:'reduce'});c.setDefaultTimeout(5000);
const errs=[];p.on('pageerror',e=>{errs.push(e.message);console.log(e.stack)});
if(!shots)await p.route('https://fonts.g*/**',r=>r.abort());
await p.clock.setFixedTime(new Date(2026,11,23,12));
await p.goto(new URL('public/index.html',import.meta.url).href);
const shot=n=>shots&&p.screenshot({path:`${shots}/${n}.png`});
const has=async(s,t)=>assert.ok((await p.innerText(s)).replace(/\s+/g,' ').includes(t),`${s} mist "${t}":\n${await p.innerText(s)}`);
const wide=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'zijwaarts scrollen');
await shot('inlog');await p.click('#fIn .vol');await has('#eIn','naam');await p.fill('#inaam','Sam');await p.click('#fIn .vol');await p.waitForSelector('#inlog',{state:'hidden'});
await shot('start');
const dicht=(pg,d)=>pg.waitForSelector(d,{state:'hidden'});
const kies=(pg,n,v)=>pg.locator(`label:has([name=${n}][value="${v}"])`).click();
const ga=async r=>{if(await p.isVisible('.terug'))await p.click('.terug');if(r)await p.click(`#menu [data-ga=${r}]`)};
const cat=async(pg,soort,naam,bedrag,icoon,per)=>{await pg.locator(`#lijst [data-nieuw=${soort}]`).click();await pg.fill('#pnaam',naam);if(bedrag)await pg.fill('#pbudget',bedrag);if(per)await kies(pg,'pper',per);if(icoon)await kies(pg,'icoon',icoon);if(naam==='Huur')await shot('categorie');await pg.click('#fPot .vol');await dicht(pg,'#dPot')};
const add=async(bedrag,wat,pot,datum,{per,inn,eind}={})=>{await p.click('#plus');if(inn)await kies(p,'soort','in');await p.fill('#bedrag',bedrag);await p.fill('#wat',wat);if(datum)await p.fill('#datum',datum);if(pot)await p.locator('#chips label',{hasText:pot}).click();if(per)await kies(p,'per',per);if(eind)await p.fill('#eind',eind);if(wat==='Koffie')await shot('form');await p.click('#fPost .vol');await dicht(p,'#dPost')};
const op=bedrag=>p.click('#fPost .vol').then(()=>dicht(p,'#dPost'));

await has('#lijst','eerste categorie voor uitgaven');
await cat(p,'in','Loon Sam','3.450');
for(const x of [['Boodschappen','140','mand','week'],['Huur','1.150','huis'],['Stroom & gas','185,50','stroom'],['Vervoer','160','trein'],['Voetbal Finn','540','kind','jaar'],['Uit eten','120','eten'],['Koffie & lunch','90','munt']])await cat(p,'uit',...x);
await has('#lijst','over van € 606,67'); // 140 x 52 / 12
await has('#lijst','over van € 45');await has('#menu','Nog verwacht');
await add('84,35','Albert Heijn','Boodschappen');await add('212.40','Weekboodschappen','Boodschappen','2026-12-12');
await add('1150','Huur','Huur','2026-12-01',{per:'maand'});await add('142,80','Diner <b>oma</b>','Uit eten','2026-12-20');
await add('3450','Loon','Loon Sam','2026-12-01',{per:'maand',inn:true});
await has('#kop','€ 1.860,45');await has('#lijst','€ 22,80 te veel');await has('#kop','nog 9 dagen');
// dag, week, jaar en een einddatum
await add('3,50','Koffie','Koffie','2026-12-21',{per:'dag',eind:'2027-01-02'}); // 11 keer in december
await add('45','Trein','Vervoer','2026-12-01',{per:'week'}); // 1 8 15 22 29
await add('540','Contributie','Voetbal','2026-01-31',{per:'jaar'});
await p.click('#kop [data-kies]');await shot('maanden');await p.click('#ditmaand');
await has('#lijst','€ 51,50 over van € 90');await has('#lijst','€ 65 te veel');await has('#kop','€ 1.596,95');
await wide();await shot('thuis');
// grafiek aflopen: na 1 december is loon min huur en trein over
{await p.locator('.lijn').scrollIntoViewIfNeeded();const b=await p.locator('.lijn').boundingBox();await p.mouse.move(b.x+b.width*11.6/31,b.y+30);await has('#punt','€ 1.997,60 over na za 12 dec');await p.mouse.move(5,5);assert.equal(await p.innerText('#punt'),'');await p.evaluate(()=>document.querySelector('#app').scrollTop=0)}
if(shots){await p.evaluate(()=>document.querySelector('#app').scrollTop=99999);await shot('thuis2');await p.evaluate(()=>document.querySelector('#app').scrollTop=0)}
await has('#menu','Koffie');
const maandUit=async(m,wat)=>{await p.click('#smaand [data-kies]');while(+(await p.innerText('#jnr'))<+m.slice(0,4))await p.click('#jplus');while(+(await p.innerText('#jnr'))>+m.slice(0,4))await p.click('#jmin');await p.click(`#maanden [data-m="${m}"]`);await p.fill('#q',wat);return p.locator('#inhoud .rij').count()};
await ga('boekje');
assert.equal(await maandUit('2026-12','Koffie'),11);assert.equal(await maandUit('2027-01','Koffie'),2);assert.equal(await maandUit('2027-02','Koffie'),0);
assert.equal(await maandUit('2027-01','Trein'),4);assert.equal(await maandUit('2027-01','Contributie'),1);assert.equal(await maandUit('2027-02','Contributie'),0);assert.equal(await maandUit('2026-11','Trein'),0);
// alleen deze keer: trein op 12 januari duurder, de rest blijft
await maandUit('2027-01','Trein');await p.locator('.rij[data-datum="2027-01-12"]').click();await p.selectOption('#bereik','een');await p.fill('#bedrag','60');await op();
await has('#inhoud','€ 60,00');assert.equal(await maandUit('2027-01','Trein'),4);
// vanaf hier: huur omhoog vanaf februari, januari blijft
await maandUit('2027-02','Huur');await p.locator('#inhoud .rij').click();await p.fill('#bedrag','1200');await op();
await has('#inhoud','€ 1.200,00');await maandUit('2027-01','Huur');await has('#inhoud','€ 1.150,00');assert.equal(await maandUit('2027-01','Huur'),1);
// alle volgende verwijderen en terugzetten
await maandUit('2027-01','Trein');await p.locator('.rij[data-datum="2027-01-19"]').click();await p.click('#wisAl');await dicht(p,'#dPost');
await p.waitForFunction(()=>document.querySelectorAll('#inhoud .rij').length===2);await p.click('#toast button');await p.waitForFunction(()=>document.querySelectorAll('#inhoud .rij').length===4);
await maandUit('2026-12','');await wide();await shot('boekje');
// kalender, vaste posten
await ga('kalender');await p.click('[data-dag="2026-12-29"]');await has('#inhoud','Trein');await wide();await shot('kalender');
await ga('vast');await has('#inhoud','Uitgaven € 1.496,46 per maand');await has('#inhoud','€ 195 p.m.');await has('#inhoud','€ 45 p.m.');await wide();await shot('vast');
// sparen telt mee in wat er over is
await ga('sparen');await p.click('[data-doel]');await p.fill('#dnaam','Zomer in Zeeland');await p.fill('#dbedrag','1200');await p.fill('#ddatum','2027-06-15');await p.click('#fDoel .vol');await dicht(p,'#dDoel');
await p.click('#plus');await p.fill('#ibedrag','300');await p.click('#fInleg .vol');await dicht(p,'#dInleg');
await has('#inhoud','Nog € 900');await has('#inhoud','€ 150 per maand');await wide();await shot('doel');
await ga('');await has('#kop','€ 1.296,95');
// categorie: budget alleen deze maand
await p.locator('.strook',{hasText:'Boodschappen'}).click();await p.click('[data-potwijzig]');await p.fill('#pbudget','700');await kies(p,'pper','maand');await p.selectOption('#geldt','x');await p.click('#fPot .vol');await dicht(p,'#dPot');
await has('#inhoud','van € 700');await wide();await shot('categoriescherm');await p.click('#smaand [data-stap="1"]');await has('#inhoud','606,67');await p.click('#smaand [data-stap="-1"]');await ga('');
// nieuwe categorie vanuit het bijschrijven; foute invoer
await p.click('#plus');await kies(p,'soort','in');await p.fill('#bedrag','60');await p.click('#cnieuw');await p.fill('#pnaam','Oppassen');await p.click('#fPot .vol');await dicht(p,'#dPot');
assert.ok(await p.locator('#chips label',{hasText:'Oppassen'}).locator('input').isChecked());assert.equal(await p.inputValue('#bedrag'),'60');await p.click('#dPost [data-dicht]');
await p.click('#plus');await p.fill('#wat','albert heijn');await p.press('#wat','Tab');assert.ok(await p.locator('#chips label',{hasText:'Boodschappen'}).locator('input').isChecked());
await p.fill('#bedrag','abc');await p.click('#fPost .vol');await has('#ePost','bedrag');await p.click('#dPost [data-dicht]');
await ga('jaar');await has('#inhoud','dec');await wide();await shot('jaar');await ga('samen');await shot('samen');await wide();await ga('');
// gegevens van de vorige versie (van/tot/dag) blijven werken
await p.evaluate(()=>{const k='huishoudboekje',a=JSON.parse(localStorage[k]);a['vast/oud']={soort:'uit',c:1000,wat:'Krant',pot:'',dag:31,van:'2026-11',tot:'2027-02',t:1};localStorage[k]=JSON.stringify(a)});
await p.reload();await ga('boekje');for(const [m,n] of [['2026-10',0],['2026-11',1],['2027-02',1],['2027-03',0]])assert.equal(await maandUit(m,'Krant'),n,m);
await maandUit('2027-02','Krant');await has('#inhoud','28 februari');await maandUit('2026-12','');await ga('');
await p.setViewportSize({width:1280,height:860});await wide();await shot('breed');await ga('vast');await shot('breed3');await ga('');await p.emulateMedia({colorScheme:'dark',reducedMotion:'reduce'});await p.locator('.strook',{hasText:'Uit eten'}).click();await shot('breed2');
{ // overgangen aan: kaart open en weer dicht
  const g=await c.newPage();g.on('pageerror',e=>errs.push(e.message));await g.route('https://fonts.g*/**',r=>r.abort());await g.goto(new URL('public/index.html',import.meta.url).href);
  await g.waitForSelector('#gtitel:has-text("Hoi Sam")');if(shots)await g.screenshot({path:shots+'/hoi.png'});await g.waitForSelector('#inlog',{state:'hidden'});
  await g.locator('.strook',{hasText:'Uit eten'}).click();await g.waitForSelector('#scherm h2:has-text("Uit eten")');await g.waitForTimeout(600);await g.click('.terug');await g.waitForSelector('#scherm',{state:'hidden'});
  await g.waitForTimeout(600);await g.click('#plus');await g.waitForSelector('#dPost[open]');await g.waitForTimeout(500);await g.click('#dPost [data-dicht]');await g.waitForSelector('#dPost',{state:'hidden'});await g.close();
}
// gedeelde opslag, met een nagebootste Claude-database
const mock=mag=>{
  const D={},L=new Set(),geel=()=>L.forEach(f=>f());window.D=D;window.geel=geel;
  const q=(col,w)=>({where:(k,o,v)=>q(col,[k,v]),async get(){window.gehaald=(window.gehaald||0)+1;return{metadata:{fromCache:false},docs:Object.keys(D).filter(p=>p.startsWith(col+'/')&&(!w||D[p][w[0]]===w[1])).map(p=>({id:p.split('/')[1],data:()=>D[p]}))}},onSnapshot(cb){const f=()=>cb({metadata:{fromCache:false},docs:Object.keys(D).filter(p=>p.startsWith(col+'/')&&(!w||D[p][w[0]]===w[1])).map(p=>({id:p.split('/')[1],data:()=>Object.freeze(D[p])}))});L.add(f);setTimeout(f);return()=>L.delete(f)}});
  const db={collection:c=>q(c),doc:p=>({set:async d=>{if(window.kapot)throw{code:'unavailable'};D[p]=d;geel()},delete:async()=>{delete D[p];geel()}})};
  const user={id:async()=>'u1',can:async()=>mag,profiles:async ids=>Object.fromEntries(ids.map(i=>[i,{name:i==='u1'?'Sam':'Noor'}]))};
  window.claude={use:async n=>n==='db'?db:user};
};
for(const mag of [true,false]){
  const g=await c.newPage();g.on('pageerror',e=>errs.push(e.message));await g.route('https://fonts.g*/**',r=>r.abort());
  await g.addInitScript(mock,mag);await g.goto(new URL('public/index.html',import.meta.url).href);
  if(!mag){await g.waitForSelector('text=Je bent nog geen bewerker');assert.ok(!await g.isVisible('#plus'));continue}
  await g.fill('#inaam','Sam');await g.click('#fIn .vol');await g.waitForSelector('#inlog',{state:'hidden'});await cat(g,'uit','Boodschappen','400');await g.waitForSelector('.strook:has-text("Boodschappen")');
  const nu=await g.evaluate(()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-01'});
  // iemand anders schrijft bij terwijl het boekje openstaat
  await g.evaluate(nu=>{D['posten/x']={soort:'uit',c:1250,wat:'Bakker',pot:'',datum:nu,y:+nu.slice(0,4),t:1,door:'u2'};geel()},nu);
  await g.click('#menu [data-ga=boekje]');await g.waitForSelector('#inhoud .rij:has-text("Bakker"):has-text("Noor")');
  await g.evaluate(()=>window.kapot=true);await g.click('#plus');await g.fill('#bedrag','9');await g.click('#fPost .vol');
  await g.waitForSelector('text=Niet opgeslagen');assert.equal(await g.inputValue('#bedrag'),'9');
}
{ // naar beneden trekken: laadrondje, zwart, en verse gegevens
  const k=await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,locale:'nl-NL'}),g=await k.newPage();g.on('pageerror',e=>errs.push(e.message));
  await g.route('https://fonts.g*/**',r=>r.abort());await g.addInitScript(mock,true);await g.goto(new URL('public/index.html',import.meta.url).href);await g.fill('#inaam','Sam');await g.click('#fIn .vol');await g.waitForSelector('#inlog',{state:'hidden'});await g.waitForSelector('.leeg');
  const nu=await g.evaluate(()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')});
  await g.evaluate(m=>{D['potjes/stil']={naam:'Stil erbij',kleur:1,van:m,t:1}},nu); // zonder melding: alleen verversen vindt dit
  const cdp=await k.newCDPSession(g),tik=(type,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:195,y}]});
  const trek=async tot=>{await tik('touchStart',200);for(let y=220;y<=tot;y+=20)await tik('touchMove',y)};
  await trek(240);await tik('touchEnd');await g.waitForTimeout(100);assert.equal(await g.evaluate(()=>window.gehaald),undefined); // te kort
  await trek(440);assert.ok(await g.evaluate(()=>+document.querySelector('#laad').style.opacity===1));if(shots)await g.screenshot({path:shots+'/trek.png'});
  await tik('touchEnd');await g.waitForSelector('#laad.bezig');await g.waitForSelector('.strook:has-text("Stil erbij")');await g.waitForSelector('#laad:not(.bezig)',{state:'attached'});
  assert.equal(await g.evaluate(()=>document.querySelector('#app').style.translate),'');
  for(const s of ['html','body'])assert.equal(await g.evaluate(s=>getComputedStyle(document.querySelector(s)).backgroundColor,s),'rgb(10, 11, 14)');
}
assert.deepEqual(errs,[]);await b.close();console.log('ok');
