// Doorloopt de app in een echte browser, met de lokale opslag.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const shots=process.env.SHOTS;
const b=await chromium.launch(), c=await b.newContext({viewport:{width:390,height:844},locale:'nl-NL'}), p=await c.newPage();
const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route('https://fonts.g*/**',r=>r.abort());
await p.clock.setFixedTime(new Date(2026,11,23,12));
await p.goto(new URL('index.html',import.meta.url).href);
const shot=n=>shots&&p.screenshot({path:`${shots}/${n}.png`});
const sum=()=>p.innerText('#sum'), has=async(s,t)=>assert.ok((await p.innerText(s)).replace(/\s+/g,' ').includes(t),`${s} mist "${t}":\n${await p.innerText(s)}`);
const wide=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'zijwaarts scrollen');
await shot('start');
await p.fill('#b-in','3.450');
for(const [i,v] of ['600','1.150','185,50','140','160','90','120','300'].entries())await p.fill('#b'+i,v);
await p.click('#fStart .main');
await has('#sum','€ 3.450');await has('#shelves','€ 185,50');
const add=async(bedrag,wat,pot,datum,{vast,inn}={})=>{await p.click('#add');if(inn)await p.check('#sIn',{force:true});await p.fill('#bedrag',bedrag);await p.fill('#wat',wat);if(datum)await p.fill('#datum',datum);if(pot)await p.locator('#chips label',{hasText:pot}).click();if(vast)await p.check('#elke');await p.click('#fPost .main');await p.waitForSelector('#dPost',{state:'hidden'})};
await add('84,35','Albert Heijn','Boodschappen');await add('212.40','Weekboodschappen','Boodschappen','2026-12-12');
await add('1150','Huur','Huur','2026-12-01',{vast:true});await add('142,80','Diner <b>oma</b>','Uit eten','2026-12-20');
await add('45','Trein','Vervoer','2026-12-29');await add('25','Marktplaats','','2026-12-18',{inn:true});
await has('#sum','€ 1.840,45');await has('#shelves','€ 22,80 te veel');await has('#view','Diner <b>oma</b>');await has('#view','Komt nog');
await wide();await shot('potjes');
// zelfde omschrijving kiest zelf het potje
await p.click('#add');await p.fill('#wat','albert heijn');await p.press('#wat','Tab');
assert.ok(await p.locator('#chips label',{hasText:'Boodschappen'}).locator('input').isChecked());await shot('form');await p.click('#dPost [data-close]');
// foute invoer
await p.click('#add');await p.fill('#bedrag','abc');await p.click('#fPost .main');await has('#ePost','bedrag');await p.click('#dPost [data-close]');
// vaste last wijzigen vanaf januari laat december staan
await p.click('#next');await p.click('[data-v=vast]');await has('#view','€ 1.150,00');
await p.locator('.row',{hasText:'Huur'}).click();await p.fill('#bedrag','1200');await p.click('#fPost .main');await p.waitForSelector('#dPost',{state:'hidden'});
await has('#view','€ 1.200,00');await p.click('#prev');await has('#view','€ 1.150,00');assert.ok(!(await p.innerText('#view')).includes('1.200'));
// budget: alleen deze maand
await p.click('[data-v=potjes]');await p.locator('.jar',{hasText:'Boodschappen'}).click();await p.fill('#pbudget','700');await p.selectOption('#geldt','x');await p.click('#fPot .main');
await has('#shelves','van € 700');await p.click('#next');await has('#shelves','van € 600');await p.click('#prev');
// verwijderen en ongedaan maken
await p.click('[data-v=boekje]');await p.locator('.row',{hasText:'Trein'}).click();await p.click('#wis');await p.waitForSelector('.row:has-text("Trein")',{state:'detached'});
await p.click('#toast button');await has('#view','Trein');await wide();await shot('boekje');
await p.fill('#q','albert');assert.equal(await p.locator('#view .row').count(),1);await p.fill('#q','');
// potje weg: alleen vanaf deze maand, ongedaan te maken
await p.click('[data-v=jaar]');await has('#view','december');await wide();await shot('jaar');
await p.reload();await has('#sum','€ 1.840,45');
await p.setViewportSize({width:1280,height:900});await p.emulateMedia({colorScheme:'dark'});await wide();await shot('breed');
// gedeelde opslag, met een nagebootste Claude-database
const mock=mag=>{
  const D={},L=new Set(),geel=()=>L.forEach(f=>f());window.D=D;window.geel=geel;
  const q=(col,w)=>({where:(k,o,v)=>q(col,[k,v]),onSnapshot(cb){const f=()=>cb({metadata:{fromCache:false},docs:Object.keys(D).filter(p=>p.startsWith(col+'/')&&(!w||D[p][w[0]]===w[1])).map(p=>({id:p.split('/')[1],data:()=>Object.freeze(D[p])}))});L.add(f);setTimeout(f);return()=>L.delete(f)}});
  const db={collection:c=>q(c),doc:p=>({set:async d=>{if(window.kapot)throw{code:'unavailable'};D[p]=d;geel()},delete:async()=>{delete D[p];geel()}})};
  const user={id:async()=>'u1',can:async()=>mag,profiles:async ids=>Object.fromEntries(ids.map(i=>[i,{name:i==='u1'?'Sam':'Noor'}]))};
  window.claude={use:async n=>n==='db'?db:user};
};
for(const mag of [true,false]){
  const g=await c.newPage();g.on('pageerror',e=>errs.push(e.message));await g.route('https://fonts.g*/**',r=>r.abort());
  await g.addInitScript(mock,mag);await g.goto(new URL('index.html',import.meta.url).href);
  if(!mag){await g.waitForSelector('text=Je bent nog geen bewerker');assert.ok(!await g.isVisible('#add'));continue}
  await g.fill('#b0','400');await g.click('#fStart .main');await g.waitForSelector('.jar:has-text("Boodschappen")');
  const nu=await g.evaluate(()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-01'});
  // iemand anders schrijft bij terwijl het boekje openstaat
  await g.evaluate(nu=>{D['posten/x']={soort:'uit',c:1250,wat:'Bakker',pot:'',datum:nu,y:+nu.slice(0,4),t:1,door:'u2'};geel()},nu);
  await g.waitForSelector('.row:has-text("Bakker"):has-text("Noor")');
  await g.evaluate(()=>window.kapot=true);await g.click('#add');await g.fill('#bedrag','9');await g.click('#fPost .main');
  await g.waitForSelector('text=Niet opgeslagen');assert.equal(await g.inputValue('#bedrag'),'9');
}
assert.deepEqual(errs,[]);await b.close();console.log('ok');
