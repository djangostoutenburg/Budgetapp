// Reservekopie, Excel, agenda en bankafschrift.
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
const zaai=async l=>{await p.evaluate(l=>{const a=JSON.parse(localStorage.huishoudboekje);for(const[k,d]of l)if(d)a[k]=d;else delete a[k];localStorage.huishoudboekje=JSON.stringify(a);location.hash=''},l);await p.reload();await dicht('#inlog')};
const toastweg=()=>p.evaluate(()=>document.querySelector('#toast').firstChild.textContent='');
await tijd(2026,11,10);await p.goto(url);await p.fill('#inaam','Sam');await p.click('#fIn .vol');await dicht('#inlog');
await cat('in','Salaris','2000');await cat('uit','Boodschappen','300');
await zaai([['posten/oud',{soort:'uit',c:1234,wat:'=1+1 <b>&',pot:'',datum:'2023-05-06',y:2023,door:'lokaal',t:1}],['posten/koffie',{soort:'uit',c:350,wat:'Koffie',pot:'',datum:'2026-12-04',y:2026,door:'lokaal',t:2}],
  ['vast/huur',{soort:'uit',c:90000,wat:'Huur; flat, nr 2',pot:'',per:'maand',start:'2026-10-31',dag:31,door:'lokaal',t:3}],['taken/t1',{titel:'Vuilnis',wie:'',datum:'2026-12-15',per:'',t:4}]]);
await p.click('#menu [data-ga=gegevens]');assert.ok(!await p.isVisible('#plus'));await shot('y1');
const laad=async w=>{const[d]=await Promise.all([p.waitForEvent('download'),p.click(`[data-haal=${w}]`)]);const f=await d.path();return[d.suggestedFilename(),f]};

// kopie: ook posten van jaren die niet in beeld zijn
const [kn,kf]=await laad('kopie');assert.equal(kn,'huishoudboekje-2026-12-10.json');const k=JSON.parse(readFileSync(kf));assert.deepEqual(k.docs,await db());assert.ok(k.docs['posten/oud']);
// terugzetten: gewist komt terug, nieuw blijft staan, onzin wordt geweigerd
const zet=(id,name,t)=>p.setInputFiles(id,{name,mimeType:'text/plain',buffer:Buffer.isBuffer(t)?t:Buffer.from(t)});
await zaai([['posten/oud',null],['posten/koffie',null],['posten/nieuw',{soort:'uit',c:1,wat:'Nieuw',pot:'',datum:'2026-12-01',y:2026,t:9}]]);await p.click('#menu [data-ga=gegevens]');
for(const x of['geen json','{"app":"huishoudboekje","docs":{"posten/x":{"c":"<img>"}}}','{"app":"huishoudboekje","docs":{"anders/x":{}}}','{"app":"huishoudboekje","docs":{"vast/x":{"c":1,"soort":"uit","per":"raar","start":"2026-01-01"}}}']){await zet('#terugbestand','k.json',x);await has('#toast','geen kopie');assert.ok(!await p.isVisible('#dTerug'));await toastweg()}
await zet('#terugbestand','k.json',readFileSync(kf));await has('#tterug','10 december 2026');await has('#tterug','2 regels');await p.click('#fTerug .vol');await dicht('#dTerug');assert.deepEqual(await db(),{...k.docs,'posten/nieuw':(await db())['posten/nieuw']});assert.ok((await db())['posten/nieuw']);
await zaai([['posten/nieuw',null]]);await p.click('#menu [data-ga=gegevens]');

// Excel en agenda
const [xn,xf]=await laad('excel');assert.equal(xn,'huishoudboekje-2026-12-10.xlsx');if(shots)writeFileSync(shots+'/boekje.xlsx',readFileSync(xf));const xt=readFileSync(xf).toString('utf8');assert.ok(xt.startsWith('PK')&&xt.includes('=1+1 &lt;b&gt;&amp;')&&!xt.includes('<f>'));
const [,af]=await laad('agenda'),ics=readFileSync(af,'utf8');if(shots)writeFileSync(shots+'/boekje.ics',ics);const los=ics.replace(/\r\n /g,'');
assert.deepEqual([...los.matchAll(/DTSTART;VALUE=DATE:(\d+)/g)].map(m=>m[1]).slice(0,4),['20261231','20270131','20270228','20270331']);assert.ok(los.includes('SUMMARY:Huur\\; flat\\, nr 2 €\u00a0900 betalen'));assert.ok(los.includes('SUMMARY:Vuilnis')&&los.includes('TRIGGER:-PT6H'));assert.ok(ics.split('\r\n').every(r=>Buffer.byteLength(r)<=75));

// bank: verschillende bestanden lezen
// de lezer zelf, los uit de app gehaald
const bron=readFileSync(new URL('public/index.html',import.meta.url),'utf8').split('/* ---- bankafschrift ---- */')[1].split('const winkel=')[0];
const leesbank=new Function("const pad=n=>String(n).padStart(2,'0'),last=m=>new Date(+m.slice(0,4),+m.slice(5),0).getDate();"+bron+';return leesbank')();
const lees=t=>leesbank(t)?.rijen.map(r=>[r.datum,r.soort,r.c,r.wat]);
const ing='"Datum";"Naam / Omschrijving";"Rekening";"Tegenrekening";"Code";"Af Bij";"Bedrag (EUR)";"Mutatiesoort";"Mededelingen";"Saldo na mutatie";"Tag"\n'+[['20261205','Albert Heijn 1503 UTRECHT','Af','23,45','a'],['20261204','Koffietent "De Boon"','Af','3,50','b'],['20261203','Albert Heijn 1777','Af','10,00','c'],['20261203','Albert Heijn 1777','Af','10,00','c'],['20261202','Werkgever BV','Bij','2.000,00','d'],['20261130','Verhuurder','Af','900,00','e'],['20261129','Bakker Bart','Af','4,00','f']].map(([d,n,s,x,o])=>`"${d}";"${n.replace(/"/g,'""')}";"NL00X";"";"BA";"${s}";"${x}";"Betaalautomaat";"${o}";"1,00";""`).join('\n');
assert.deepEqual((await lees(ing)).slice(0,2),[['2026-12-05','uit',2345,'Albert Heijn 1503 UTRECHT'],['2026-12-04','uit',350,'Koffietent "De Boon"']]);assert.equal((await lees(ing)).length,7);
assert.deepEqual(await lees('"IBAN/BBAN","Munt","BIC","Volgnr","Datum","Rentedatum","Bedrag","Saldo na trn","Tegenrekening IBAN/BBAN","Naam tegenpartij","Omschrijving-1"\r\n"NL00RABO","EUR","RABONL2U","001","2026-12-01","2026-12-01","-12,50","+100,00","","Jumbo, Utrecht","pin"\r\n'),[['2026-12-01','uit',1250,'Jumbo, Utrecht']]);
assert.deepEqual(await lees('123456789\tEUR\t20261201\t100,00\t87,50\t20261201\t-12,50\tBEA, Betaalpas                   Jumbo Utrecht,PAS123             NR:1\n123456789\tEUR\t20261202\t87,50\t187,50\t20261202\t100,00\t/TRTP/SEPA OVERBOEKING/IBAN/NL00/BIC/X/NAME/J Jansen/REMI/terug\n'),[['2026-12-01','uit',1250,'Jumbo Utrecht'],['2026-12-02','in',10000,'J Jansen']]);
assert.deepEqual(await lees("01-12-2026,NL00ASNB,NL11,Spotify,,,,EUR,100.00,EUR,-10.99,01-12-2026,01-12-2026,1,IDB,2,,'abonnement',3\n"),[['2026-12-01','uit',1099,'Spotify']]);
assert.deepEqual(await lees('"01-12-2026","NL00TRIO","1.250,00","Credit","Werk","NL1","ET","loon","2.000,00"\n'),[['2026-12-01','in',125000,'Werk']]);
assert.deepEqual(await lees('KNAB EXPORT;;;;\nRekeningnummer;Transactiedatum;Valutacode;CreditDebet;Bedrag;Tegenrekeningnummer;Tegenrekeninghouder;Omschrijving\nNL00;01-12-2026;EUR;D;12,50;NL1;Lidl;pin\n'),[['2026-12-01','uit',1250,'Lidl']]);
assert.deepEqual(await lees('"Date","Interest Date","Amount","Account","Counterparty","Name","Description"\n"2026-12-01","2026-12-01","-1,234.50","NL","NL","Shop","x"\n'),[['2026-12-01','uit',123450,'Shop']]);
assert.deepEqual(await lees('Datum;Bedrag;Richting;Naam\n01-12-2026;5,00;D;Kiosk\n'),[['2026-12-01','uit',500,'Kiosk']]);
assert.equal(await lees('hallo;daar\n1;2'),undefined);

// inlezen: categorie raden, dubbel overslaan, eigen invoer herkennen
await zet('#bankbestand','x.csv','niets;hier');await has('#toast','herken ik niet');await zet('#bankbestand','ing.csv',ing);await has('#titel','Bankafschrift');await has('#inhoud','Staat er waarschijnlijk al in: Koffie');await has('#inhoud','Staat er waarschijnlijk al in: Huur');await has('#plus','Zet 5 in je boekje');
const sel=n=>p.locator('.bankrij',{hasText:n}).first().locator('select');assert.equal(await sel('Albert Heijn 1503').locator('option:checked').innerText(),'Boodschappen');await shot('y2');
await sel('Bakker').selectOption({label:'Boodschappen'});await p.locator('.bankrij',{hasText:'Werkgever'}).locator('.vink').click();await has('#plus','Zet 4 in');await p.click('#plus');await has('#titel','Boekje');await has('#toast','4 regels');await has('#inhoud','Albert Heijn 1777');assert.equal(await telt('posten/b-'),4);
await p.click('#toast button');await p.waitForFunction(()=>!Object.keys(localStorage.huishoudboekje?JSON.parse(localStorage.huishoudboekje):{}).some(k=>k.startsWith('posten/b-')));
await p.click('.terug');await p.click('#menu [data-ga=gegevens]');await zet('#bankbestand','ing.csv',ing);await has('#plus','Zet 5 in');await p.click('#plus');await has('#titel','Boekje');await p.click('.terug');await p.click('#menu [data-ga=gegevens]');
await zet('#bankbestand','ing.csv',ing);await has('#inhoud','5 regels stonden er al in');assert.equal(await p.locator('.bankrij').count(),2);assert.equal(await telt('posten/b-'),5);
assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errs,[]);await b.close();console.log('bestanden ok');
