import {collection,doc,getDocs,getFirestore,serverTimestamp,setDoc} from 'firebase/firestore/lite';
import {requireAuth,requireUser} from '@/firebase/config';
import {decodeProgress,type UnitProgress,type RemoteUnitProgress} from '@/core/progress';

const db=()=>getFirestore(requireAuth().app);
export async function publishUnitProgress(uid:string,record:UnitProgress){
 requireUser(uid);
 if(record.qcUid!==uid)throw Error('Pemilik progres tidak sesuai.');
 const ref=doc(db(),'inspectionProgress',record.projectId,'units',record.unitId);
 await setDoc(ref,{...record,updatedAt:serverTimestamp()});
 requireUser(uid);
}
export async function listProjectProgress(uid:string,projectId:string):Promise<RemoteUnitProgress[]>{
 requireUser(uid);
 if(!/^project-[A-Za-z0-9_-]{1,72}$/.test(projectId))throw Error('ID project tidak valid.');
 const snapshot=await getDocs(collection(db(),'inspectionProgress',projectId,'units'));
 requireUser(uid);
 return snapshot.docs.map(d=>{
  const record=decodeProgress(d.data(),d.id);
  if(record.projectId!==projectId)throw Error('Project progres tidak sesuai.');
  return record;
 });
}
