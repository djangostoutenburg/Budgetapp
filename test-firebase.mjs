// Draait tegen de Firebase-emulators, dus met de echte firestore.rules. Zie README.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const {chromium}=createRequire(import.meta.url)('playwright');
const shots=process.env.SHOTS,sdk=process.env.FIREBASE_SDK,URL_='http://127.0.0.1:5000/',errs=[],b=await chromium.launch();
async function apparaat(){
  const c=await b.newContext({viewport:{width:390,height:844},locale:'nl-NL',reducedMotion:'reduce',permissions:['clipboard-read','clipboard-write']}),p=await c.newPage();c.setDefaultTimeout(9000);
  p.on('pageerror',e=>errs.push(e.message));if(!shots)await p.route('https://fonts.g*/**',r=>r.abort());
  if(sdk)await p.route('https://www.gstatic.com/firebasejs/**',r=>r.fulfill({contentType:'text/javascript',headers:{'access-control-allow-origin':'*'},body:readFileSync(sdk+'/'+r.request().url().split('/').pop())}));
  return p;
}
const has=(p,s,t)=>p.waitForFunction(([s,t])=>document.querySelector(s)?.innerText.replace(/\s+/g,' ').includes(t),[s,t]).catch(async()=>assert.fail(`${s} mist "${t}": ${await p.innerText(s)}`));
const dicht=(p,d)=>p.waitForSelector(d,{state:'hidden'}),shot=(p,n)=>shots&&p.screenshot({path:`${shots}/${n}.png`});
const account=async(p,m,w='geheim123')=>{await p.fill('#mail',m);await p.fill('#ww',w);await p.click('#fDeur .vol')};
const naam=async(p,n,h)=>{await p.fill('#inaam',n);if(h)await p.fill('#ihuis',h);await p.click('#fIn .vol');await dicht(p,'#inlog')};
const samen=p=>p.click('#menu [data-ga=samen]');

const sam=await apparaat();await sam.goto(URL_);await sam.waitForSelector('#mail');
await account(sam,'sam@voorbeeld.nl','kort');await has(sam,'#eDeur','8 tekens');await shot(sam,'fb1');
await account(sam,'sam@voorbeeld.nl');await sam.waitForSelector('#begin');await shot(sam,'fb2');
await sam.fill('#plak','onzin');await sam.click('#fDeur .licht');await has(sam,'#eDeur','geen uitnodiging');
await sam.click('#begin');await naam(sam,'Sam','Thuis');
await samen(sam);await sam.click('#plus');await sam.fill('#lnaam','Noor');await sam.click('#fLid .vol');await dicht(sam,'#dLid');
await sam.click('#kopieer');await has(sam,'#toast','gekopieerd');const link=(await sam.evaluate(()=>navigator.clipboard.readText())).match(/http\S+/)[0];
await shot(sam,'fb3');await sam.click('#kopieer');await sam.waitForTimeout(400);assert.ok((await sam.evaluate(()=>navigator.clipboard.readText())).endsWith(link)); // zelfde link

// Noor opent de link, maakt een account en kiest zichzelf
const noor=await apparaat();await noor.goto(link);await has(noor,'#gtekst','uitgenodigd');assert.ok(!noor.url().includes('mee-'));
await account(noor,'noor@voorbeeld.nl');await has(noor,'#gtitel','Welkom bij Thuis');await noor.locator('[data-benik]',{hasText:'Noor'}).click();await dicht(noor,'#inlog');
// live over en weer
await noor.click('#plus');await noor.fill('#bedrag','12,50');await noor.fill('#wat','Bakker');await noor.click('#fPost .vol');await dicht(noor,'#dPost');
await sam.click('.terug');await has(sam,'#menu','Bakker');await has(sam,'#menu','Noor');
// herladen: nog ingelogd, alles er nog
await sam.reload();await dicht(sam,'#inlog');await has(sam,'#menu','Bakker');

// een vreemde kan nergens bij, ook niet rechtstreeks
const vreemd=await apparaat();await vreemd.goto(URL_);await account(vreemd,'x@voorbeeld.nl');await vreemd.waitForSelector('#begin');
const [,hid,code]=link.match(/mee-([^-]+)-(.+)/);
await vreemd.fill('#plak',`mee-${hid}-${'a'.repeat(24)}`);await vreemd.click('#fDeur .licht');await has(vreemd,'#eDeur','werkt niet meer');
const mag=(p,f)=>p.evaluate(async([hid,f])=>{const F=await import('https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js'),A=await import('https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js'),{getApp}=await import('https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js');
  const fs=F.getFirestore(getApp()),uid=A.getAuth().currentUser.uid,d=(...x)=>F.doc(fs,'huizen',hid,...x);
  try{await new Function('F','fs','d','uid','hid','return '+f)(F,fs,d,uid,hid);return true}catch(e){if(e.code!=='permission-denied')throw e;return false}},[hid,f]);
for(const f of ["F.getDocsFromServer(F.collection(fs,'huizen',hid,'posten'))","F.getDocFromServer(d())","F.getDocsFromServer(F.collection(fs,'huizen'))","F.getDocsFromServer(F.collection(fs,'gebruikers'))","F.setDoc(d('posten','x'),{y:2026})","F.setDoc(d('toegang',uid),{})","F.setDoc(d('toegang',uid),{code:'x'})","F.updateDoc(d(),{maker:uid})","F.updateDoc(d(),{code:'b'.repeat(24),tot:F.Timestamp.now()})"])assert.equal(await mag(vreemd,f),false,f);
// een lid mag alles in het boekje, maar niet de maker worden, anderen weghalen of een eeuwige link maken
assert.equal(await mag(noor,"F.getDocsFromServer(F.collection(fs,'huizen',hid,'posten'))"),true);
for(const f of ["F.updateDoc(d(),{maker:uid})","F.updateDoc(d(),{code:'b'.repeat(24),tot:F.Timestamp.fromMillis(Date.now()+99*864e5)})","F.setDoc(d('iets','x'),{a:1})","F.deleteDoc(d('toegang',uid))"])assert.equal(await mag(noor,f),false,f);

// de vreemde begint zelf; de uitnodiging vraagt daarna of hij wil overstappen
await vreemd.click('#begin');await naam(vreemd,'Xander','Elders');await vreemd.goto(URL_+'#mee-'+hid+'-'+code);await has(vreemd,'#gtitel','Overstappen');await vreemd.click('#blijf');await dicht(vreemd,'#inlog');await has(vreemd,'#menu','Elders');

// een boodschap van Noor staat meteen bij Sam, en de kopie bevat alles
for(const x of [noor,sam])await x.evaluate(()=>location.hash='lijst');await noor.fill('#lwat','Melk');await noor.press('#lwat','Enter');await has(sam,'#inhoud','Melk');
await sam.evaluate(()=>location.hash='gegevens');{const[dl]=await Promise.all([sam.waitForEvent('download'),sam.click('[data-haal=kopie]')]),k=JSON.parse(readFileSync(await dl.path(),'utf8')).docs;assert.ok(Object.values(k).some(x=>x.wat==='Melk')&&Object.keys(k).some(x=>x.startsWith('posten/'))&&Object.keys(k).some(x=>x.startsWith('leden/')))}
for(const x of [noor,sam])await x.evaluate(()=>location.hash='');

// Noor kan Sam niet verwijderen; Sam haalt Noor weg en de oude link werkt dan ook niet meer
await samen(noor);await noor.locator('.lid',{hasText:'Sam'}).click();assert.ok(!await noor.isVisible('#lidweg'));
await samen(sam);await sam.locator('.lid',{hasText:'Noor'}).click();await sam.click('#lidweg');await dicht(sam,'#dLid');
assert.equal(await mag(noor,"F.getDocsFromServer(F.collection(fs,'huizen',hid,'posten'))"),false);
await noor.goto(link);await noor.reload();await noor.waitForSelector('#begin');await has(noor,'#toast','werkt niet meer');

// uitloggen, verkeerd wachtwoord, weer inloggen
await sam.locator('.lid',{hasText:'Sam'}).click();await sam.click('#uitlog');await sam.waitForSelector('#vergeet');await shot(sam,'fb4');
await account(sam,'sam@voorbeeld.nl','verkeerd1');await has(sam,'#eDeur','klopt niet');
await sam.click('#vergeet');await has(sam,'#eDeur','krijg je een mail');
await account(sam,'sam@voorbeeld.nl');await dicht(sam,'#inlog');await has(sam,'#menu','Bakker');
// alleen de app zelf staat online
for(const f of ['firestore.rules','test.mjs','README.md','firebase.json','.firebaserc'])assert.equal((await fetch(URL_+f)).status,404,f);
for(const f of ['firebase.js','manifest.webmanifest','icoon.png'])assert.equal((await fetch(URL_+f)).status,200,f);
assert.deepEqual(errs,[]);await b.close();console.log('firebase ok');
