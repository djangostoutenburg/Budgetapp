// Haalt de supermarktprijzen op en zet ze klaar voor de app, in public/prijzen.json.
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
writeFileSync(new URL('public/prijzen.json',import.meta.url),`{"op":"${op}","w":{\n`+Object.entries(w).map(([k,a])=>`"${k}":[\n${a.map(x=>JSON.stringify(x)).join(',\n')}\n]`).join(',\n')+'\n}}\n');
console.log(`Prijzen${op?' van '+op:''}: `+Object.entries(w).map(([k,a])=>`${k} ${a.length}`).join(', '));
