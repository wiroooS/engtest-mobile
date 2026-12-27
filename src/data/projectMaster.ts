import {collection,doc,getDoc,getDocs,getFirestore,runTransaction,serverTimestamp} from 'firebase/firestore/lite';
import {requireAuth,requireUser} from '@/firebase/config';
import {validateProject,type ProjectMaster} from '@/core/projectMaster';
import {unitKey} from '@/core/trainset';
const db=()=>getFirestore(requireAuth().app);
export async function listDrafts(uid:string){
 requireUser(uid);const docs=await getDocs(collection(db(),'projectDrafts'));requireUser(uid);
 return docs.docs.map(d=>{const p=validateProject(d.data());if(p.id!==d.id)throw Error('ID project tidak sesuai.');return p;}).sort((a,b)=>a.name.localeCompare(b.name));
}
export async function listPublished(uid:string){
 requireUser(uid);const docs=await getDocs(collection(db(),'inspectionProjects'));requireUser(uid);
 return docs.docs.map(d=>{const p=validateProject(d.data(),true);if(p.id!==d.id||p.revision<1)throw Error('Project terbit tidak valid.');return p;}).sort((a,b)=>a.name.localeCompare(b.name));
}
export async function readPublished(uid:string,id:string){
 requireUser(uid);const snap=await getDoc(doc(db(),'inspectionProjects',id));requireUser(uid);
 if(!snap.exists())throw Error('Project belum dipublikasikan QE.');
 const p=validateProject(snap.data(),true);if(p.id!==id||p.revision<1)throw Error('Project terbit tidak valid.');return p;
}
export async function saveDraft(uid:string,input:ProjectMaster):Promise<ProjectMaster>{
 requireUser(uid);const d=db(),ref=doc(d,'projectDrafts',input.id),p=validateProject(input);
 const saved=await runTransaction(d,async tx=>{
  requireUser(uid);const snap=await tx.get(ref),old=snap.exists()?validateProject(snap.data()):null;
  if((old?.revision??0)!==p.revision)throw Error('Draf berubah. Muat ulang project.');
  const next=validateProject({...p,revision:p.revision+1});
  tx.set(ref,{...next,updatedBy:uid,updatedAt:serverTimestamp()});
  return next;
 });requireUser(uid);return saved;
}
export async function publishDraft(uid:string,id:string,revision:number):Promise<ProjectMaster>{
 requireUser(uid);const d=db(),draft=doc(d,'projectDrafts',id),published=doc(d,'inspectionProjects',id);
 const result=await runTransaction(d,async tx=>{
  requireUser(uid);const snap=await tx.get(draft),previous=await tx.get(published);
  if(!snap.exists())throw Error('Simpan draf terlebih dahulu.');
  const p=validateProject(snap.data(),true);
  if(p.id!==id||p.revision!==revision)throw Error('Draf berubah. Muat ulang project.');
  if(!p.trainsets.length)throw Error('Tambahkan minimal satu trainset sebelum publikasi.');
  if(!p.unitInventory.length||p.trainsets.some(t=>!p.unitInventory.some(u=>u.trainset===t)))throw Error('QE harus menentukan unit untuk setiap trainset sebelum publikasi.');
  if(previous.exists()){
   const before=validateProject(previous.data(),true);
   if(before.revision>=p.revision)throw Error('Revisi ini sudah dipublikasikan.');
   const afterKeys=new Set(p.trainsets.map(v=>v.toLocaleLowerCase('id')));
   if(before.trainsets.some(v=>!afterKeys.has(v.toLocaleLowerCase('id'))))throw Error('Trainset yang sudah dipublikasikan tidak boleh dihapus atau diganti nomornya.');
   const currentUnits=new Set(p.unitInventory.map(u=>unitKey(u.trainset,u.productNo)));
   if(before.unitInventory.some(u=>!currentUnits.has(unitKey(u.trainset,u.productNo))))throw Error('Unit yang sudah dipublikasikan tidak boleh dihapus atau dipindah trainset.');
  }
  tx.set(published,{...p,updatedBy:uid,updatedAt:serverTimestamp()});return p;
 });requireUser(uid);return result;
}
