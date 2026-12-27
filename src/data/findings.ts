import {doc,getDoc,getFirestore,runTransaction,serverTimestamp} from 'firebase/firestore/lite';
import {requireAuth,requireUser} from '@/firebase/config';
import {decodeFinding,nextFindingRevision,normalizeFinding,validResultId,type Finding,type FindingInput} from '@/core/finding';
function target(uid:string,resultId:string){
 requireUser(uid);
 if(!validResultId(resultId))throw Error('ID inspeksi tidak valid.');
 const db=getFirestore(requireAuth().app);
 return {db,ref:doc(db,'users',uid,'findings',resultId)};
}
export async function readFinding(uid:string,resultId:string):Promise<Finding|null>{
 const {ref}=target(uid,resultId);
 const snap=await getDoc(ref);
 requireUser(uid);
 return snap.exists()?decodeFinding(snap.data(),uid,resultId):null;
}
export async function saveFinding(uid:string,resultId:string,input:FindingInput,expected:number|null):Promise<Finding>{
 const values=normalizeFinding(input),{db,ref}=target(uid,resultId);
 const saved=await runTransaction(db,async tx=>{
  requireUser(uid);
  const snap=await tx.get(ref);
  const old=snap.exists()?decodeFinding(snap.data(),uid,resultId):null;
  const next={...values,uid,resultId,revision:nextFindingRevision(old,expected)};
  if(old)tx.update(ref,{...next,updatedAt:serverTimestamp()});
  else tx.set(ref,{...next,updatedAt:serverTimestamp()});
  return next;
 });
 requireUser(uid);
 return saved;
}
export async function deleteFinding(uid:string,resultId:string,expected:number):Promise<void>{
 const {db,ref}=target(uid,resultId);
 await runTransaction(db,async tx=>{
  requireUser(uid);
  const snap=await tx.get(ref);
  if(!snap.exists())throw Error('Catatan sudah dihapus. Muat ulang.');
  const old=decodeFinding(snap.data(),uid,resultId);
  nextFindingRevision(old,expected);
  tx.delete(ref);
 });
 requireUser(uid);
}
