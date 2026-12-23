// Recepten en weekmenu: personen, winkel, budget en de boodschappenlijst. De prijzen in deze test zijn verzonnen, de recepten zijn de echte.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {controleer,lees} from './recepten.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const shots=process.env.SHOTS,b=await chromium.launch(),errs=[],c=await b.newContext({viewport:{width:390,height:844},locale:'nl-NL',reducedMotion:'reduce',acceptDownloads:true}),p=await c.newPage();
c.setDefaultTimeout(5000);p.on('pageerror',e=>{errs.push(e.message);console.log(e.stack)});if(!shots)await p.route('https://fonts.g*/**',r=>r.abort());
const url=new URL('public/index.html',import.meta.url).href,tijd=(...d)=>p.clock.setFixedTime(new Date(...d,12));
const dicht=d=>p.waitForSelector(d,{state:'hidden'}),has=(s,t)=>p.waitForFunction(([s,t])=>document.querySelector(s)?.innerText.replace(/\s+/g,' ').includes(t),[s,t],{timeout:4000}).catch(async()=>assert.fail(`${s} mist "${t}": ${await p.innerText(s)}`)),shot=n=>shots&&p.screenshot({path:`${shots}/${n}.png`});
const db=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('huishoudboekje'))||{}),telt=async k=>Object.keys(await db()).filter(x=>x.startsWith(k)).length,kies=(n,v)=>p.locator(`label:has([name=${n}][value="${v}"])`).click();
const cat=async(s,n,x)=>{await p.locator(`#lijst [data-nieuw=${s}]`).click();await p.fill('#pnaam',n);await p.fill('#pbudget',x);await p.click('#fPot .vol');await dicht('#dPot')};
const boek=JSON.parse(readFileSync(new URL('public/recepten.json',import.meta.url),'utf8'));
// het receptenboek zelf: recepten.mjs controleert elk recept, ook op vlees in vegetarische recepten
assert.deepEqual(controleer(boek).fout,[]);for(const[k,o]of Object.entries(boek.ing)){assert.ok(o.n&&['g','ml','st'].includes(o.e),k);new RegExp(o.z)}
const fout=(id,w)=>controleer({ing:boek.ing,r:boek.r.map(r=>r.id===id?{...r,...w}:r)}).fout.length;assert.ok(fout('dahl',{h:['Bak de kip gaar.','Kook de rijst gaar.','Roer alles om.','Klaar, eet smakelijk.']})&&fout('dahl',{min:5})&&fout('dahl',{i:[['onbekend',3]]})&&fout('dahl',{b:'x'}));assert.throws(()=>lees('#x|X|5|5|p|K|m\nzand 3\nHoi',boek.ing));
// na deze datum verschenen recepten doen in deze test niet mee, op één na: dat komt een dag later
boek.r=boek.r.filter(r=>!r.d||r.d<='2027-01-05').map(r=>({...r,d:r.id==='wraplasagne'?'2027-01-06':r.id==='citroencake'?'2027-01-07':r.d&&r.d<'2026-12-31'?r.d:undefined}));const teller=boek.r.length-1;
// verzonnen prijzen: ah en jumbo hebben alles in één maat, lidl mist gehakt; ah verkoopt ook een grote zak uien en losse aardappelen
const pr={op:'2026-12-20',w:{ah:[],jumbo:[],lidl:[]},i:{}};for(const[k,o]of Object.entries(boek.ing))for(const[w,c]of[['ah',200],['jumbo',150],['lidl',100]]){if(w==='lidl'&&k==='gehakt')continue;(pr.i[k]??={})[w]=[[pr.w[w].push([w+' '+k,o.e==='st'?'4 stuks':'500 g',c])-1,o.e==='st'?4:500]]}
pr.i.ui.ah.push([pr.w.ah.push(['ah uien groot','1 kg',300])-1,10]);pr.i.aardappel.ah=[[pr.w.ah.push(['ah aardappelen los','1 kg',120])-1,1000,1]];
await p.addInitScript(([a,b])=>{window.proefprijzen=a;window.proefrecepten=b},[pr,boek]);
const menu=()=>p.evaluate(()=>location.hash='weekmenu'),huis=async k=>Object.fromEntries(Object.entries(await db()).filter(([x])=>x.startsWith('huis/'+k)));
await tijd(2027,0,6);await p.goto(url);await p.fill('#inaam','Sam');await p.click('#fIn .vol');await dicht('#inlog'); // woensdag 6 januari 2027
await cat('uit','Boodschappen','400');await p.click('#menu [data-ga=lijst]');await p.click('#inhoud [data-ga=recepten]');
// zoeken en filteren
await has('#inhoud',teller+' recepten');
// elke dag nieuwe: vandaag bovenaan, morgen nog verborgen
await has('#inhoud','Nieuw vandaag Ovenschotel met wraps, bonen en kaas');await has('#inhoud','Morgen komen er weer nieuwe recepten bij');await p.fill('#rq','yoghurt');assert.ok(!(await p.innerText('#inhoud')).includes('Citroentaart'));await p.fill('#rq','');await p.click('[data-rf=nieuw]');await has('#inhoud','1 recept,');
// uitgebreide pagina: hoeveelheden in de stappen groeien mee, favoriet bewaren
await p.click('[data-rf=""]');await p.fill('#rq','dahl');await p.locator('#inhoud .rij').first().click();for(const t of['Klaar in 40 minuten Zelf bezig 15 minuten','Dit heb je nodig 2 pannen','Tips','Eens anders','Bewaren','Allergie'])await has('#inhoud',t);await has('#inhoud','100 ml water');await p.click('[data-rp="1"]');await has('#inhoud','200 ml water');await p.click('[data-rp="-1"]');
await p.click('[data-fav]');await p.waitForSelector('[data-fav][aria-pressed=true]');await p.click('#terug');await p.fill('#rq','');await p.click('[data-rf=fav]');await has('#inhoud','1 recept,');await has('#inhoud','favoriet');
// zoet en ontbijt staan er wel, maar niet voor het weekmenu
await p.click('[data-rf=z]');await has('#inhoud','Warme appelcrumble');await p.locator('#inhoud .rij',{hasText:'appelcrumble'}).click();await has('#inhoud','gluten, melk');assert.ok(!await p.isVisible('#plus'));await p.click('#terug');await p.click('[data-rf=""]');await p.fill('#rq','tofu');await has('#inhoud','2 recepten,');await has('#inhoud','Roergebakken tofu');await p.fill('#rq','');await p.click('[data-rf=vis]');await has('#inhoud','Zalm uit de oven');assert.ok(!(await p.innerText('#inhoud')).includes('bolognese'));await p.click('[data-rf=""]');
// een recept voor meer personen: hoeveelheden en hele verpakkingen
await p.locator('#inhoud .rij',{hasText:'Spaghetti bolognese'}).first().click();await has('#titel','Spaghetti bolognese');await has('#inhoud','1 persoon');for(let i=0;i<7;i++)await p.click('[data-rp="1"]');
await has('#inhoud','8 personen');await has('#inhoud','spaghetti 800 g');await has('#inhoud','uien 2');await has('#inhoud','teentjes knoflook 4');await has('#inhoud','olijfolie 2 el');
// gehakt 2, spaghetti 2, tomaat 4 (1600 g; 12% tekort mag niet), puree 1, kaas 1, ui 1, knoflook 1, wortel 1 = 13 pakken van 2 euro
await has('#inhoud','Kopen bij Albert Heijn € 26');await shot('r1');
// in het weekmenu zetten
await p.click('#plus');assert.equal(await p.inputValue('#dgdag'),'2027-01-06');assert.equal(await p.inputValue('#dgp'),'8');await p.fill('#dgp','0');await p.click('#fDag .vol');await has('#eDag','1 tot 20');await p.fill('#dgp','4');await p.click('#fDag .vol');await dicht('#dDag');await has('#titel','Weekmenu');await has('#inhoud','woensdag Spaghetti bolognese 45 min, 4 personen');
// winkel, budget en personen
await p.click('[data-minst]');await p.fill('#mib','x');await p.click('#fMinst .vol');await has('#eMinst','klopt niet');await p.fill('#mib','30');await p.fill('#mip','4');await p.click('#fMinst .vol');await dicht('#dMinst');await has('#inhoud','Nog over € 12');await has('#inhoud','€ 18 van € 30'); // 9 pakken
await has('#inhoud','Lidl 1 geschat € 9,75'); // 8 x 1 euro, en gehakt geschat op 1,75
// een tweede recept via een lege dag: gedeelde ingrediënten samen
await p.click('[data-kd="2027-01-07"]');await has('#inhoud','Kies een recept voor donderdag 7 januari');await p.fill('#rq','hutspot');await p.locator('#inhoud .rij').first().click();assert.equal(await p.innerText('#plus'),'Kies voor donderdag');await p.click('#plus');await has('#titel','Weekmenu');await has('#inhoud','donderdag Hutspot');
await has('#inhoud','uien 5 nodig, ah uien groot € 3');await has('#inhoud','half-om-halfgehakt 1 kg nodig, 2 × ah gehakt € 4');await has('#inhoud','aardappelen 1,2 kg nodig, ah aardappelen los € 1,44');await shot('r2');
// al in huis, en kruiden die op zijn
await p.click('[data-heb=ui]');await p.waitForSelector('[data-heb=ui][aria-pressed=true]');await p.click('[data-mee=olie]');await p.waitForSelector('[data-mee=olie][aria-pressed=false]');
// op de lijst; nog een keer maakt niets dubbel en laat afgevinkte dingen staan
await p.click('#plus');await has('#titel','Boodschappen');await has('#inhoud','2 × ah gehakt');let l=await huis('bs-m20270104-');assert.ok(!l['huis/bs-m20270104-ui']&&l['huis/bs-m20270104-olie']);assert.deepEqual([l['huis/bs-m20270104-aardappel'].c,l['huis/bs-m20270104-aardappel'].maat],[144,'1,2 kg']);const n=Object.keys(l).length;await shot('r3');
await p.locator('#inhoud .taak',{hasText:'ah spaghetti'}).locator('.vink').click();await p.click('#inhoud [data-ga=weekmenu]');assert.equal(await p.innerText('#plus'),'Werk de lijst bij');await p.click('#plus');await has('#titel','Boodschappen');l=await huis('bs-');assert.equal(Object.keys(l).length,n);assert.ok(l['huis/bs-m20270104-spaghetti'].af);
// van het menu gehaald: verdwijnt ook van de lijst na bijwerken
await p.click('#inhoud [data-ga=weekmenu]');await p.click('[data-md="2027-01-07"]');await p.click('#dgweg');await dicht('#dDag');await p.waitForSelector('[data-kd="2027-01-07"]');await p.click('#plus');await has('#titel','Boodschappen');l=await huis('bs-');assert.ok(!l['huis/bs-m20270104-aardappel']&&l['huis/bs-m20270104-gehakt'].n===undefined);
// de week vullen binnen budget, en ongedaan maken
await menu();await p.click('[data-minst]');await p.fill('#mib','60');await p.selectOption('#mie','veg');await p.click('#fMinst .vol');await dicht('#dMinst');await p.click('[data-vul]');await has('#toast','4 recepten gekozen');let w=await huis('wm-');assert.equal(Object.keys(w).length,5);
const veg=id=>!boek.r.find(r=>r.id===id).i.some(([k])=>/^v[li]$/.test(boek.ing[k].d));for(const[k,x]of Object.entries(w))if(!k.endsWith('-06'))assert.ok(veg(x.r)&&!/[lz]/.test(boek.r.find(r=>r.id===x.r).t),x.r);assert.equal(new Set(Object.values(w).map(x=>x.r)).size,5);await has('#inhoud','Nog over');
const dag8=w['huis/wm-2027-01-08'].r;await p.click('[data-ander="2027-01-08"]');await p.waitForFunction(o=>JSON.parse(localStorage.huishoudboekje)['huis/wm-2027-01-08'].r!==o,dag8);
// te duur: een voorstel om te ruilen
await p.click('[data-minst]');await p.fill('#mib','20');await p.click('#fMinst .vol');await dicht('#dMinst');await has('#inhoud','Boven je budget');await has('#inhoud','Dat scheelt ongeveer');const duur=JSON.stringify(await huis('wm-'));await p.click('[data-ruil]');await p.waitForFunction(o=>JSON.stringify(Object.fromEntries(Object.entries(JSON.parse(localStorage.huishoudboekje)).filter(([k])=>k.startsWith('huis/wm-'))))!==o,duur);
// een andere winkel kiezen, en een andere week
await p.click('[data-mw=jumbo]');await p.waitForSelector('[data-mw=jumbo][aria-pressed=true]');assert.equal((await huis('menuinst'))['huis/menuinst'].w,'jumbo');await p.click('[data-wk="1"]');await has('#inhoud','Volgende week');assert.equal(await p.locator('[data-kd]').count(),7);assert.ok(!await p.isVisible('#plus'));
// dagen omruilen door te verplaatsen
await p.click('[data-wk="0"]');w=await huis('wm-');await p.click('[data-md="2027-01-06"]');await p.selectOption('#dgdag','2027-01-09');await p.click('#fDag .vol');await dicht('#dDag');await p.waitForFunction(o=>JSON.parse(localStorage.huishoudboekje)['huis/wm-2027-01-06'].r===o,w['huis/wm-2027-01-09'].r);assert.equal((await huis('wm-2027-01-09'))['huis/wm-2027-01-09'].r,w['huis/wm-2027-01-06'].r);
// eigen recept, met een poging tot html
await p.click('#inhoud [data-ga=recepten]');await p.fill('#rq','');await p.click('#plus');await p.click('#fRecept .vol');await has('#eRecept','Geef het recept een naam');await p.fill('#rcnaam','<b>Oma’s</b> pan');await p.fill('#rcp','2');await p.fill('#rcing','500 g rundergehakt\n3 grote uien\n½ citroen\n2 el olijfolie\n1 blik tomatenblokjes\n2 laurierblaadjes\nwitte bonen in tomatensaus');
await has('#rcvoor','Herkend: 500 g rundergehakt, 3 uien, ½ citroen, 2 el olijfolie, 400 g tomatenblokjes (blik). Zonder prijs: laurierblaadjes, witte bonen in tomatensaus.');await p.fill('#rcstap','1. Bak alles\n2. Klaar');await p.click('#fRecept .vol');await dicht('#dRecept');await has('#titel','<b>Oma’s</b> pan');await has('#inhoud','4 personen');await has('#inhoud','rundergehakt 1 kg');await has('#inhoud','laurierblaadjes 4');await has('#inhoud','Van 2 ingrediënten is geen prijs bekend');await shot('r4');
await p.click('[data-rlijst]');await has('#titel','Boodschappen');await has('#inhoud','Laurierblaadjes');await p.evaluate(()=>location.hash='recepten');await p.click('[data-rf=eigen]');await has('#inhoud','1 recept,');await p.locator('#inhoud .rij').click();await p.click('[data-rwijzig]');assert.equal(await p.inputValue('#rcp'),'2');assert.ok((await p.inputValue('#rcing')).startsWith('500 g'));await p.click('#rcweg');await dicht('#dRecept');await has('#inhoud','nog geen eigen recepten');await p.click('#toast button');await has('#inhoud','Oma');
// terugknop, verversen en de reservekopie
await p.locator('#inhoud .rij').click();await p.click('#terug');await has('#titel','Recepten');await p.click('#terug');await has('#titel','Boodschappen');await menu();await p.reload();await has('#titel','Weekmenu');await has('#inhoud','zaterdag '+w['huis/wm-2027-01-06'].n);
await p.evaluate(()=>location.hash='');await has('#menu','Vandaag eten jullie');await p.evaluate(()=>location.hash='gegevens');const kopie=await db(),[dl]=await Promise.all([p.waitForEvent('download'),p.click('[data-haal=kopie]')]);const bestand=await dl.path();
await p.evaluate(()=>{const a=JSON.parse(localStorage.huishoudboekje);for(const k in a)if(/^huis\/(wm|rc|wh|rf)-/.test(k))delete a[k];localStorage.huishoudboekje=JSON.stringify(a)});await p.reload();await dicht('#inlog');
await p.evaluate(()=>location.hash='gegevens');await p.setInputFiles('#terugbestand',{name:'k.json',mimeType:'application/json',buffer:Buffer.from('{"app":"huishoudboekje","docs":{"huis/rc-x":{"n":"x","i":"nee","h":[]}}}')});await has('#toast','geen kopie');
await p.setInputFiles('#terugbestand',{name:'k.json',mimeType:'application/json',buffer:readFileSync(bestand)});await p.waitForSelector('#dTerug');await p.click('#fTerug .vol');await dicht('#dTerug');await p.waitForFunction(n=>Object.keys(JSON.parse(localStorage.huishoudboekje)).length===n,Object.keys(kopie).length);assert.deepEqual(await huis('wm-'),Object.fromEntries(Object.entries(kopie).filter(([k])=>k.startsWith('huis/wm-'))));
for(const h of['recepten','recept-hutspot','weekmenu']){await p.evaluate(h=>location.hash=h,h);await p.waitForTimeout(150);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),h)}
assert.deepEqual(errs,[]);await b.close();console.log('recepten ok');
