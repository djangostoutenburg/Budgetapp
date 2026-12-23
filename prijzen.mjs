// Haalt de supermarktprijzen op en zet ze klaar voor de app, in public/prijzen.json.
// Zoekt ook bij elk ingrediënt uit public/recepten.json de passende producten.
// Bron: https://github.com/supermarkt/checkjebon (MIT-licentie). Gebruik: node prijzen.mjs [bestand jjjj-mm-dd]
import {readFileSync,writeFileSync} from 'node:fs';
const [bestand,dag]=process.argv.slice(2),net=t=>String(t??'').replace(/\s+/g,' ').trim();
let bron,op=dag||'';
if(bestand)bron=JSON.parse(readFileSync(bestand,'utf8'));
else{
  const r=await fetch('https://raw.githubusercontent.com/supermarkt/checkjebon/main/data/supermarkets.json');if(!r.ok)throw Error('Prijzen ophalen lukte niet: '+r.status);bron=await r.json();
  try{const c=await(await fetch('https://api.github.com/repos/supermarkt/checkjebon/commits?path=data/supermarkets.json&per_page=1')).json();op=c[0].commit.committer.date.slice(0,10)}catch{} // zonder datum zegt de app dat er geen datum bekend is
}
const EENHEID=[[/^(kilogram|kilo|kg)s?$/,'kg'],[/^(gram|grams|gr|grm|g)$/,'g'],[/^(milliliters?|mililiters?|ml)$/,'ml'],[/^(centiliter|cl)$/,'cl'],[/^(liters?|ltr|l)$/,'l'],[/^(stuks?|st)$/,'stuks']];
function maat(s,naam){
  let t=net(s).toLowerCase().replace(/^(los )?per /,'').split(/ [•-] /)[0].replace(/^ca\.?\s*/,'');
  if(!t){const m=/(\d+\s*x\s*)?\d+(?:[.,]\d+)?\s*(?:kg|gram|gr|g|ml|cl|liter|l|stuks)$/i.exec(net(naam));t=m?m[0].toLowerCase():''}
  if(t==='stuk')return'1 stuk';if(t==='kilo'||t==='kg')return'1 kg';
  const m=/^(?:(\d+)\s*x\s*)?(\d+(?:[.,]\d+)?)\s*([a-z]+)\.?$/.exec(t),e=m&&EENHEID.find(([r])=>r.test(m[3]))?.[1];if(!e)return t.slice(0,30);
  let n=+m[2].replace(',','.'),u=e;if(e==='g'&&n>=1000){n/=1000;u='kg'}else if(e==='ml'&&n>=1000){n/=1000;u='l'}else if(e==='cl'&&n>=100){n/=100;u='l'}
  return(m[1]&&m[1]!=='1'?m[1]+' x ':'')+String(+n.toFixed(3)).replace('.',',')+' '+(u==='stuks'&&n===1?'stuk':u);
}
const w={};
for(const {n:winkel,d} of bron){
  let a=d.map(x=>[net(x.n).slice(0,120),maat(x.s,x.n),Math.round(x.p*100)]).filter(x=>x[0]&&x[2]>0&&x[2]<100000);
  if(winkel==='lidl'){ // geen tijdelijke actieartikelen (naam eindigt op een code) en niets waarvan de prijs onduidelijk is
    a=a.filter(x=>!/-\d{5,}$/.test(x[0]));const zie={};for(const x of a)(zie[x[0].toLowerCase()]??=[]).push(x);
    a=a.filter(x=>x[1]||zie[x[0].toLowerCase()].every(y=>!y[1]&&y[2]===x[2]))}
  a=[...new Map(a.map(x=>[x.join('|').toLowerCase(),x])).values()];if(a.length)w[winkel]=a;
}
if(Object.keys(w).length<5)throw Error('De bron ziet er anders uit dan verwacht. De prijzen zijn niet vernieuwd.');
// Welke producten horen bij welk ingrediënt uit public/recepten.json? i: {ui:{ah:[[plek in de lijst, inhoud in de eenheid van het ingrediënt, 1 als het los per kilo gaat]]}}
const LEEG=new Set(`ah jumbo jumbos plus spar lidl aldi vomar dirk hoogvliet poiesz dekamarkt deka dekavers profi g woon gwoon beste de het een van bio biologisch biologische organic verse vers hollandse hollands nederlandse los losse per stuk stuks st grote groot kleine middel voordeel voordeelverpakking voordeelpak grootverpakking kleinverpakking xxl xl extra zak net bak bakje schaal schaaltje tros pak blik pot fles familiepak huismerk neutraal excellent streeckgenoten beter leven ster ca circa fairtrade demeter basic naturel original origineel originele classic klassieke klassiek traditioneel traditionele zonnatura smaakt terra ekoplaza melkan perla zuivere puur pure gram kilo kg gr ml cl liter ltr l x euroma verstegen silvo honig lassie barilla cecco grand italia buitoni mutti heinz hak bonduelle conimex tan go koopmans maggi knorr calve remia unox kips cirio oro pomi bertolli carbonell arla campina friesche vlag optimel zaanse hoeve zaanlander milner galbani zanetti santa maria el paso old casa fiesta kikkoman lee kum kee princess john west rio mare fishermans choice bakers trots lekker lekkere klasse i ii premium selectie selection vriesvers daily chef delicata delhaize markant mooi mooie leverno combino italiamo fairglobe milbona freshona kania baresa vitasia deluxe solevita select golden sun duc s the inproba saitaku valle del sole tipiak seeberger your nature duo trio jongs`.split(' '));
const kern=n=>n.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\([^)]*\)/g,' ').replace(/\d+([.,]\d+)?\s*%/g,' ').replace(/\b\d+([.,]\d+)?\s*(x|g|gr|gram|kg|kilo|ml|cl|l|liter|stuks?|st|pack)?\b/g,' ').replace(/[^a-z]+/g,' ').split(' ').filter(x=>x&&!LEEG.has(x)).join(' ');
const IN={kg:[1000,'g'],g:[1,'g'],l:[1000,'ml'],ml:[1,'ml'],cl:[10,'ml'],stuk:[1,'st'],stuks:[1,'st']};
function inhoud(o,m){ // hoeveel zit erin, in de eenheid van het ingrediënt
  const r=/^(?:(\d+) x )?(\d+(?:,\d+)?) (kg|g|l|ml|cl|stuks?)\b/.exec(m);let n,t;if(r){n=(+r[1]||1)*+r[2].replace(',','.')*IN[r[3]][0];t=IN[r[3]][1]}else if(/^(bos|net|krop|pak|bol|pot|schaal|tros|plant)/.test(m)||!m&&o.l){n=1;t='st'}else return 0;
  return+(o.e==='st'?t==='st'?n*(o.s||1):o.g?n/o.g:0:t==='st'?o.g?n*o.g:0:n).toFixed(2);
}
const {ing}=JSON.parse(readFileSync(new URL('public/recepten.json',import.meta.url),'utf8')),K=Object.fromEntries(Object.entries(w).map(([k,a])=>[k,a.map(x=>kern(x[0]))])),hoort={};
for(const [id,o] of Object.entries(ing)){const z=new RegExp('^('+o.z+')$'),x=o.x&&new RegExp(o.x,'i'),moet=o.m&&new RegExp(o.m,'i');hoort[id]={};
  for(const k in w){const a=[];w[k].forEach((p,n)=>{if(!z.test(K[k][n])||x&&x.test(p[0])||moet&&!moet.test(p[0]))return;const v=inhoud(o,p[1]);if(v)a.push(/\blos\b/i.test(p[0])&&p[1]==='1 kg'?[n,v,1]:[n,v])});if(a.length)hoort[id][k]=a}
  // een prijs die per gram of stuk veel hoger ligt dan elders is een luxe soort of een fout in de bron
  const per=(k,x)=>w[k][x[0]][2]/x[1],laag=Object.keys(hoort[id]).map(k=>Math.min(...hoort[id][k].map(x=>per(k,x)))).sort((a,b)=>a-b),grens=5*laag[Math.floor(laag.length/2)];
  for(const k in hoort[id]){hoort[id][k]=hoort[id][k].filter(x=>per(k,x)<=grens);if(!hoort[id][k].length)delete hoort[id][k]}}
writeFileSync(new URL('public/prijzen.json',import.meta.url),`{"op":"${op}","w":{\n`+Object.entries(w).map(([k,a])=>`"${k}":[\n${a.map(x=>JSON.stringify(x)).join(',\n')}\n]`).join(',\n')+'\n},"i":'+JSON.stringify(hoort)+'}\n');
console.log(`Prijzen${op?' van '+op:''}: `+Object.entries(w).map(([k,a])=>`${k} ${a.length}`).join(', '));
