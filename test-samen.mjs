// Twee personen met elk een eigen account in dezelfde (nagebootste) gedeelde database.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const shots=process.env.SHOTS,D={},pages=[],errs=[],b=await chromium.launch();
const iedereen=()=>Promise.all(pages.map(p=>p.evaluate(d=>window.zet(d),D)));
async function open(uid){
  const c=await b.newContext({viewport:{width:390,height:844},locale:'nl-NL',reducedMotion:'reduce'}),p=await c.newPage();c.setDefaultTimeout(5000);
  p.on('pageerror',e=>errs.push(e.message));if(!shots)await p.route('https://fonts.g*/**',r=>r.abort());await p.clock.setFixedTime(new Date(2026,11,23,12));
  await p.exposeFunction('schrijfDb',async(k,d)=>{if(d)D[k]=d;else delete D[k];await iedereen()});
  await p.addInitScript(([uid,begin])=>{let D=begin;const L=new Set();window.zet=d=>{D=d;L.forEach(f=>f())};
    const q=(col,w)=>({where:(k,o,v)=>q(col,[k,v]),onSnapshot(cb){const f=()=>cb({metadata:{fromCache:false},docs:Object.keys(D).filter(p=>p.startsWith(col+'/')&&(!w||D[p][w[0]]===w[1])).map(p=>({id:p.split('/')[1],data:()=>Object.freeze(D[p])}))});L.add(f);setTimeout(f);return()=>L.delete(f)}});
    const db={collection:c=>q(c),doc:p=>({set:d=>schrijfDb(p,JSON.parse(JSON.stringify(d))),delete:()=>schrijfDb(p,null)})};
    const user={id:async()=>uid,can:async()=>true,profiles:async i=>Object.fromEntries(i.map(x=>[x,{name:'Account '+x}]))};
    window.claude={use:async n=>n==='db'?db:n==='user'?user:null}},[uid,{...D}]);
  await p.goto(new URL('public/index.html',import.meta.url).href);pages.push(p);await p.waitForSelector('#keuze button');return p;
}
const dicht=(p,d)=>p.waitForSelector(d,{state:'hidden'}),has=(p,s,t)=>p.waitForFunction(([s,t])=>document.querySelector(s)?.innerText.replace(/\s+/g,' ').includes(t),[s,t]).catch(async()=>assert.fail(`${s} mist "${t}": ${await p.innerText(s)}`));
const kies=(p,n,v)=>p.locator(`label:has([name=${n}][value="${v}"])`).click(),shot=(p,n)=>shots&&p.screenshot({path:`${shots}/${n}.png`});

const sam=await open('u1');
assert.ok(await sam.evaluate(()=>document.querySelector('#app').inert));
await sam.fill('#inaam','Sam');await shot(sam,'inlog2');await sam.fill('#ihuis','Thuis');await sam.click('#fIn .vol');await dicht(sam,'#inlog');assert.ok(!await sam.evaluate(()=>document.querySelector('#app').inert));await has(sam,'#menu','Thuis');
await sam.click('#menu [data-ga=samen]');await sam.click('[data-huis]');await sam.fill('#hnaam','Familie <De Vries>');await sam.click('#fHuis .vol');await dicht(sam,'#dHuis');await has(sam,'#titel','Familie <De Vries>');
for(const n of ['Noor','Finn']){await sam.click('#plus');await sam.fill('#lnaam',n);await sam.click('#fLid .vol');await dicht(sam,'#dLid')}
await has(sam,'#inhoud','Sam (jij)');await has(sam,'#inhoud','Nog niet gekoppeld');await shot(sam,'huis');

// Noor opent de uitnodiging en kiest zichzelf
const noor=await open('u2');await has(noor,'#gtitel','Welkom bij Familie <De Vries>');await shot(noor,'welkom');
assert.equal(await noor.locator('[data-benik]').count(),2); // Sam is al bezet
await noor.click('#ander');await noor.fill('#inaam','Toch niet');await noor.click('#terugkies');
await noor.locator('[data-benik]',{hasText:'Noor'}).click();await has(noor,'#gtitel','Hoi Noor');await dicht(noor,'#inlog');
// uitloggen en weer verder, zonder dat de koppeling verdwijnt
await noor.click('#menu [data-ga=samen]');await noor.locator('.lid',{hasText:'Noor'}).click();assert.ok(!await noor.isVisible('#lidweg'));await noor.click('#uitlog');await noor.waitForSelector('#verder');await noor.click('#verder');await dicht(noor,'#inlog');
assert.equal(Object.values(D).find(x=>x.naam==='Noor').uid,'u2');

// Sam geeft taken; Noor ziet ze meteen
await sam.click('.terug');await sam.click('#menu [data-ga=taken]');
const taak=async(t,wie,{datum,per,beurt}={})=>{await sam.click('#plus');await sam.fill('#ttitel',t);await sam.locator('#twie label',{hasText:wie}).click();if(datum!==undefined)await sam.fill('#tdatum',datum);if(per)await kies(sam,'tper',per);if(beurt)await sam.check('#tbeurt');if(t==='Badkamer')await shot(sam,'taakform');await sam.click('#fTaak .vol');await dicht(sam,'#dTaak')};
await taak('Vuilnis buiten zetten','Noor',{datum:'2026-12-21',per:'week'});await taak('Badkamer','Sam',{per:'week',beurt:true});await taak('Kamer opruimen','Finn',{datum:'2026-12-26'});await taak('Lamp ophangen','Iedereen',{datum:''});
await has(noor,'#menu','4 te doen');await has(noor,'#menu','had ma 21 dec gemoeten');await has(sam,'#inhoud','Te laat');await shot(sam,'taken');
assert.ok(await sam.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
await sam.locator('[data-wiens]',{hasText:'Finn'}).click();assert.equal(await sam.locator('#inhoud .taak').count(),2);await sam.click('[data-wiens=""]'); // Finn + iedereen

// te laat en wekelijks: volgende keer is maandag de 28e, niet gisteren of de 30e
const v=(p,t)=>p.locator('#inhoud .taak',{hasText:t}).locator('.vink').click(),doc=t=>Object.values(D).find(x=>x.titel===t),lid=n=>Object.entries(D).find(([k,x])=>k.startsWith('leden/')&&x.naam===n)[0].slice(6);
await noor.click('#menu [data-ga=taken]');await v(noor,'Vuilnis');await has(noor,'#toast','Volgende keer ma 28 dec');assert.equal(doc('Vuilnis buiten zetten').datum,'2026-12-28');assert.equal(doc('Vuilnis buiten zetten').wie,lid('Noor'));
await noor.click('#toast button');await has(noor,'#inhoud','Te laat');assert.equal(doc('Vuilnis buiten zetten').datum,'2026-12-21');
// om de beurt, en rond na de laatste
for(const w of ['Noor','Finn','Sam']){await v(sam,'Badkamer');await has(sam,'#toast',w);assert.equal(doc('Badkamer').wie,lid(w))}
assert.equal(doc('Badkamer').datum,'2027-01-13');
// eenmalig: naar Gedaan, met wie het deed, en weer open te zetten
await v(noor,'Lamp');await has(sam,'#inhoud','Gedaan');await has(sam,'.taak.af','Noor vandaag');await v(sam,'Lamp');await sam.waitForSelector('.taak.af',{state:'detached'});
// nieuwe persoon vanuit de taak; ingevulde tekst blijft
await sam.click('#plus');await sam.fill('#ttitel','Hond uitlaten');await sam.click('#tnieuw');await sam.fill('#lnaam','Opa');await sam.click('#fLid .vol');await dicht(sam,'#dLid');
assert.equal(await sam.inputValue('#ttitel'),'Hond uitlaten');await sam.click('#fTaak .vol');await dicht(sam,'#dTaak');assert.equal(doc('Hond uitlaten').wie,lid('Opa'));
// naam uit het huishouden bij uitgaven
await noor.click('.terug');await noor.click('#plus');await noor.fill('#bedrag','12,50');await noor.fill('#wat','Bakker');await noor.click('#fPost .vol');await dicht(noor,'#dPost');
await sam.click('.terug');await has(sam,'#menu','Bakker');await has(sam,'#menu','Noor');await shot(sam,'thuis8');
// persoon weg: taken blijven, voor iedereen
await sam.click('#menu [data-ga=samen]');await has(sam,'#inhoud','€ 12,50 uitgegeven');await sam.locator('.lid',{hasText:'Opa'}).click();await sam.click('#lidweg');await dicht(sam,'#dLid');await sam.click('.terug');await sam.click('#menu [data-ga=taken]');
await sam.waitForFunction(()=>[...document.querySelectorAll('.taak')].some(t=>/Hond uitlaten/.test(t.innerText)&&/Iedereen/.test(t.innerText)));
assert.deepEqual(errs,[]);await b.close();console.log('samen ok');
