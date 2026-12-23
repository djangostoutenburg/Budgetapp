// Koppeling met Firebase: accounts, huishoudens en de database.
// Wordt alleen geladen op het eigen webadres, niet in Claude (daar mag een pagina geen andere servers gebruiken).
// Deze sleutel is openbaar; de beveiliging zit in firestore.rules.
import {initializeApp} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import * as A from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';
import * as F from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';

const proef=location.hostname==='127.0.0.1'; // lokaal testen gebruikt nooit het echte project
const app=initializeApp({
  apiKey:'AIzaSyAi8eWcCJD1RMYyZ-iuh1xJhXt7ihicGU8',
  authDomain:'budgetten-app.firebaseapp.com',
  projectId:proef?'demo-budget':'budgetten-app',
  storageBucket:'budgetten-app.firebasestorage.app',
  messagingSenderId:'897838333530',
  appId:'1:897838333530:web:4ba524e4c111be1d332263'
});
const auth=A.getAuth(app);auth.languageCode='nl';
const fs=F.initializeFirestore(app,{ignoreUndefinedProperties:true,localCache:F.persistentLocalCache({tabManager:F.persistentMultipleTabManager()})});
if(proef){A.connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});F.connectFirestoreEmulator(fs,'127.0.0.1',8080)}

const uid=()=>auth.currentUser.uid;
const huisdoc=h=>F.doc(fs,'huizen',h),toegang=(h,u=uid())=>F.doc(fs,'huizen',h,'toegang',u),mij=()=>F.doc(fs,'gebruikers',uid());
const willekeurig=()=>[...crypto.getRandomValues(new Uint8Array(24))].map(b=>'abcdefghijkmnpqrstuvwxyz23456789'[b%32]).join('');

export const gebruiker=()=>new Promise(r=>{const stop=A.onAuthStateChanged(auth,u=>{stop();r(u)})});
export const maakAccount=(mail,ww)=>A.createUserWithEmailAndPassword(auth,mail,ww);
export const logIn=(mail,ww)=>A.signInWithEmailAndPassword(auth,mail,ww);
export const vergeten=mail=>A.sendPasswordResetEmail(auth,mail);
export async function logUit(){
  await A.signOut(auth);
  try{await F.terminate(fs);await F.clearIndexedDbPersistence(fs)}catch{} // niets achterlaten op dit apparaat
}

/* huishouden */
export async function mijnHuis(){
  const h=(await F.getDoc(mij())).data()?.huis;
  return h&&(await F.getDoc(toegang(h))).exists()?h:null;
}
export async function nieuwHuis(){
  const d=F.doc(F.collection(fs,'huizen')),b=F.writeBatch(fs);
  b.set(d,{maker:uid()});b.set(toegang(d.id),{});b.set(mij(),{huis:d.id});await b.commit();return d.id;
}
export async function doeMee(h,code){
  if(!(await F.getDoc(toegang(h))).exists())await F.setDoc(toegang(h),{code});
  await F.setDoc(mij(),{huis:h});return h;
}
const verseCode=async h=>{const code=willekeurig();await F.updateDoc(huisdoc(h),{code,tot:F.Timestamp.fromMillis(Date.now()+7*864e5)});return code};
export async function uitnodiging(h){ // een week geldig; dezelfde link zolang die nog minstens een dag werkt
  const d=(await F.getDocFromServer(huisdoc(h))).data();
  const code=d.code&&d.tot.toMillis()>Date.now()+864e5?d.code:await verseCode(h);
  return`${location.origin}/#mee-${h}-${code}`;
}
export const isMaker=async h=>(await F.getDoc(huisdoc(h))).data()?.maker===uid();
export async function haalWeg(h,u){await verseCode(h);await F.deleteDoc(toegang(h,u))} // ook de oude link werkt dan niet meer

/* zelfde vorm als de database van Claude */
export function database(h){
  const om=s=>({metadata:{fromCache:s.metadata.fromCache&&navigator.onLine},docs:s.docs});
  const vraag=q=>({where:(...w)=>vraag(F.query(q,F.where(...w))),get:async()=>om(await F.getDocsFromServer(q)),
    onSnapshot:(cb,fout)=>F.onSnapshot(q,{includeMetadataChanges:true},s=>cb(om(s)),fout)});
  // zonder internet bewaart Firestore het zelf en stuurt het later door
  const wacht=p=>navigator.onLine?p:void p.catch(()=>{});
  return{collection:c=>vraag(F.collection(fs,'huizen',h,c)),
    doc:p=>{const d=F.doc(fs,`huizen/${h}/${p}`);return{set:async x=>wacht(F.setDoc(d,x)),delete:async()=>wacht(F.deleteDoc(d))}}};
}

/* als app op het beginscherm, zonder browserbalken */
for(const[rel,href]of[['manifest','manifest.webmanifest'],['icon','icoon.png'],['apple-touch-icon','icoon.png']])document.head.append(Object.assign(document.createElement('link'),{rel,href}));
for(const[name,content]of[['mobile-web-app-capable','yes'],['apple-mobile-web-app-capable','yes'],['apple-mobile-web-app-title','Boekje'],['apple-mobile-web-app-status-bar-style','black']])document.head.append(Object.assign(document.createElement('meta'),{name,content}));
