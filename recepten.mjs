// Voegt recepten toe aan public/recepten.json en controleert het hele boek.
//   node recepten.mjs                 alleen controleren, en zeggen tot welke dag er nieuwe recepten klaarstaan
//   node recepten.mjs nieuw.txt       toevoegen: elke dag 2 nieuwe, aansluitend op wat er al klaarstaat
//   node recepten.mjs nieuw.txt --nu  toevoegen en meteen laten zien
// Zo ziet een recept in het tekstbestand eruit (hoeveelheden voor 4 personen):
//   #id|Naam|minuten totaal|minuten werk|soort|keukenspullen|bewaren
//   spaghetti 400, ui 1, olie 2el, komijn 1tl
//   Eén of twee zinnen inleiding.
//   - Een stap. Water of een andere hoeveelheid die meegroeit met het aantal personen: {400ml}
//   ! Een tip (één of meer)
//   ~ Een variatie
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
export const SOORT={p:'pasta',r:'rijst en mie',o:'uit de oven',s:'soep',h:'Hollands',w:'wereldkeuken',k:'kinderen',l:'ontbijt en lunch',z:'zoet'};
export const SPUL={K:'pan',B:'koekenpan',W:'wok',H:'braadpan',O:'ovenschaal',P:'bakplaat',T:'taart- of cakevorm',S:'staafmixer',M:'mixer'};
export const BEWAAR={i:'kan in de vriezer',k:'koelkast, niet invriezen',m:'meteen eten',r:'met rijst, vis of kwetsbaar: hooguit 1 dag'};
const PERDAG=2,F=new URL('public/recepten.json',import.meta.url),dagen=(d,n)=>new Date(Date.parse(d+'T12:00Z')+n*864e5).toISOString().slice(0,10),plat=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const VLEES=/spek|gehakt(?!e)|\bkip|worst|\bzalm|\bvis\b|witvis|tonijn|garnalen|shoarma|hamburger|biefstuk|karbonade|\bham\b|runder|(?<!vrucht)vlees/i;

const WOORD='gehakt kip olie boter bloem brood feta uien bonen toma wrap vis room kaas vlees deeg bessen kool rijst sla'.split(' ');
export function lees(tekst,ing){
  return tekst.split(/^#/m).slice(1).map(blok=>{
    const [kop,ingr,...r]=blok.trim().split('\n').map(s=>s.trim()).filter(Boolean),[id,n,min,w,t,g,b]=kop.split('|').map(s=>s.trim()),pak=c=>r.filter(s=>s[0]===c).map(s=>s.slice(1).trim());
    const i=ingr.split(',').map(s=>{const m=/^(\w+) (\d+(?:\.\d+)?)(el|tl|g|ml)?$/.exec(s.trim()),o=m&&ing[m[1]];if(!o)throw Error(`${id}: ingrediënt "${s.trim()}" klopt niet. Kies uit: ${Object.keys(ing).join(' ')}`);
      if(/l$/.test(m[3]||'')&&m[3]!=='ml'&&!o.t)throw Error(`${id}: ${m[1]} kan niet in lepels`);if(m[3]&&/^(g|ml)$/.test(m[3])&&o.e!==m[3])throw Error(`${id}: ${m[1]} gaat per ${o.e}`);return[m[1],+m[2]*(m[3]==='el'?o.t*3:m[3]==='tl'?o.t:1)]});
    return{id,n,min:+min,w:+w,t,g,b,k:r.filter(s=>!/^[-!~]/.test(s)).join(' '),i,h:pak('-'),tip:pak('!'),va:pak('~')[0]||''};
  });
}
/* fouten: het boek is niet goed. let: kijk er nog eens naar. */
export function controleer({ing,r:boek}){
  const fout=[],let_=[],ids=new Set,namen=new Set,perdag={};
  for(const r of boek){const f=t=>fout.push(`${r.id}: ${t}`),l=t=>let_.push(`${r.id}: ${t}`),h=(r.h||[]).join(' '),d=r.i.map(([k])=>ing[k]?.d),alles=[r.k,h,...r.tip||[],r.va].join(' ');
    if(!/^\w+$/.test(r.id)||ids.has(r.id))f('id is dubbel of heeft vreemde tekens');ids.add(r.id);if(!r.n||r.n.length>70||namen.has(plat(r.n)))f('naam is leeg, te lang of dubbel');namen.add(plat(r.n));
    if(!(r.min>0&&r.w>0&&r.w<=r.min))f('minuten kloppen niet');if([...r.t].some(x=>!SOORT[x]))f('onbekende soort');if(!r.g||[...r.g].some(x=>!SPUL[x]))f('onbekende keukenspullen');if(!BEWAAR[r.b])f('bewaren ontbreekt');
    if(!r.k||r.k.length<30||r.k.length>220)f('inleiding is te kort of te lang');if(r.h.length<4||r.h.some(s=>s.length<12||s.length>420))f('minstens 4 stappen van 12 tot 420 tekens');if(!r.tip?.length||!r.va)f('tip of variatie ontbreekt');
    if(r.i.length<3||new Set(r.i.map(x=>x[0])).size!==r.i.length)f('te weinig ingrediënten, of een dubbel');for(const [k,n]of r.i)if(!ing[k]||!(n>0)||n>(ing[k].e==='st'?24:4000))f(`ingrediënt ${k} klopt niet`);
    if(/[OPT]/.test(r.g)&&!/oven|grill/i.test(h))f('wel een ovenschaal of bakplaat, geen oven in de stappen');if(/oven /i.test(h)&&/^verwarm|verwarm de oven/i.test(h)&&!/graden/.test(h))f('oven zonder graden');
    if(/\d{3,} ?ml|\d ?liter/.test(h.replace(/\{\d+(ml|g)\}/g,'')))f('zet hoeveelheden in de stappen zo: {400ml}');if(/[{}]/.test(alles.replace(/\{\d+(ml|g)\}/g,'')))f('accolades kloppen niet');if(/[<>]|https?:/.test(alles+r.n))f('geen html of links');
    if(!d.some(x=>x==='vl'||x==='vi')&&VLEES.test((r.n+' '+h).replace(/vegetarisch gehakt/gi,'')))f('zonder vlees of vis, maar de stappen noemen het wel');
    if(r.i.some(([k])=>/^(kip|gehakt|hamburger|drumsticks|karbonade)/.test(k)&&ing[k].d)&&!/gaar|gare?n|helder|roze|rul/.test(h))f('zeg hoe je ziet dat het vlees gaar is');
    const mist=r.i.map(x=>x[0]).filter(k=>{const naam=plat(k+' '+(ing[k]?.n||'')).replace(/\(.*?\)/g,'');return![...naam.split(/[\/ ]/).filter(x=>x.length>1).map(x=>x.length<4?new RegExp('\\b'+x):x.slice(0,4)),...WOORD.filter(w=>naam.includes(w))].some(x=>x.test?x.test(plat(h)):plat(h).includes(x))});if(mist.length)l('niet in de stappen: '+mist.join(', '));
    if(r.i.some(([k])=>/rijst$|^(spaghetti|penne|macaroni|mie|gnocchi|aardappel|krieltjes|bulgur)$/.test(k))&&/kook/i.test(h)&&!/K/.test(r.g))l('er wordt iets gekookt, maar er staat geen pan (K) bij de spullen');
    if(r.d){if(!/^20\d\d-\d\d-\d\d$/.test(r.d)||dagen(r.d,0)!==r.d)f('dag klopt niet');perdag[r.d]=(perdag[r.d]||0)+1}
  }
  for(let a=0;a<boek.length;a++)for(let b=0;b<a;b++){const A=boek[a].i.map(x=>x[0]),B=new Set(boek[b].i.map(x=>x[0])),s=A.filter(x=>B.has(x)).length;if(s/(A.length+B.size-s)>.75)let_.push(`${boek[a].id} lijkt veel op ${boek[b].id}`)}
  for(const d in perdag)if(perdag[d]>PERDAG)fout.push(`${d}: meer dan ${PERDAG} recepten`);
  return{fout,let:let_,tot:Object.keys(perdag).sort().at(-1)};
}
export const tekst=({ing,r})=>'{"ing":{\n'+Object.entries(ing).map(([k,v])=>JSON.stringify(k)+':'+JSON.stringify(v)).join(',\n')+'\n},"r":[\n'+r.map(x=>JSON.stringify(x)).join(',\n')+'\n]}\n';

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const boek=JSON.parse(readFileSync(F,'utf8')),[bestand,nu]=process.argv.slice(2),vandaag=new Date().toLocaleDateString('sv',{timeZone:'Europe/Amsterdam'}),laat=(k,a)=>a.length&&console.log(k+'\n  '+a.join('\n  '));
  if(bestand){const nieuw=lees(readFileSync(bestand,'utf8'),boek.ing);
    if(nu!=='--nu'){const laatst=boek.r.map(x=>x.d||'').sort().at(-1),na=laatst>=vandaag?dagen(laatst,1):vandaag;nieuw.forEach((x,i)=>x.d=dagen(na,Math.floor(i/PERDAG)))}boek.r.push(...nieuw)}
  const c=controleer(boek);laat('Kijk hier nog naar:',c.let);laat('Fout:',c.fout);
  if(c.fout.length){console.log('Er is niets bewaard.');process.exit(1)}
  if(bestand)writeFileSync(F,tekst(boek));console.log(`${boek.r.length} recepten, waarvan ${boek.r.filter(x=>x.d>vandaag).length} nog moeten verschijnen. Er staan nieuwe klaar tot en met ${c.tot||'(geen)'}.`);
}
