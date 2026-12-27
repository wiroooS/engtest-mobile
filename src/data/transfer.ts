import * as FS from 'expo-file-system/legacy';
import * as Crypto from 'expo-crypto';
import {Platform} from 'react-native';
import {exportBackup,restoreBackup,validateBackupFile,getInspectionSnapshot,getResultPhoto,MAX_BACKUP_BYTES} from './database';
import {buildReport,MAX_PDF_BYTES} from '@/core/report';
import {encode64} from '@/core/binary';

const SAF=FS.StorageAccessFramework;
export type BackupFile={uri:string;name:string};
function displayName(uri:string){
 const marker='/document/',raw=uri.includes(marker)?uri.slice(uri.lastIndexOf(marker)+marker.length):uri;
 let decoded=raw;try{decoded=decodeURIComponent(raw);}catch{/* Provider may use an opaque identifier. */}
 return decoded.split('/').pop()?.split(':').pop()||'File backup';
}
async function chooseFolder(){
 if(Platform.OS!=='android')throw new Error('Ekspor dan restore folder tersedia pada Android.');
 const selection=await SAF.requestDirectoryPermissionsAsync();
 return selection.granted?selection.directoryUri:null;
}
async function writeVerified(folder:string,name:string,mime:string,content:string,encoding:FS.EncodingType){
 const uri=await SAF.createFileAsync(folder,name,mime);
 try{
  await SAF.writeAsStringAsync(uri,content,{encoding});
  const actual=await SAF.readAsStringAsync(uri,{encoding});
  if(actual!==content)throw new Error('Verifikasi file gagal.');
 }catch(e){
  try{await SAF.deleteAsync(uri,{idempotent:true});}catch{/* Report failure even if cleanup is not supported by the provider. */}
  throw e;
 }
 return {uri,name:displayName(uri)};
}
export async function reportPDF(owner:string,reportId:string){
 const snapshot=await getInspectionSnapshot(owner,reportId);
 const photos:Record<string,string>={};let encodedSize=0;
 for(const r of snapshot.records.filter(r=>r.has_photo)){
  const photo=await getResultPhoto(owner,r.id);if(!photo)throw new Error('Bukti foto hilang pada laporan.');
  encodedSize+=photo.length;if(encodedSize>MAX_PDF_BYTES*4/3)throw new Error('Foto melebihi kapasitas laporan 24 MiB.');
  photos[r.id]=photo;
 }
 const bytes=buildReport(snapshot,photos);
 const doc=snapshot.sheet.document_no.replace(/[^A-Za-z0-9._-]/g,'_');
 const id=snapshot.id.replace(/[^A-Za-z0-9_-]/g,'_');
 if(!FS.cacheDirectory)throw new Error('Penyimpanan sementara tidak tersedia.');
 const ownerKey=await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256,owner);
 const dir=FS.cacheDirectory+'engtest-pdf/'+ownerKey+'/'+id+'-R'+snapshot.revision+'/';
 const name='ENGTest-'+doc+'-R'+snapshot.revision+'-'+id+'.pdf';
 const uri=dir+name;
 await FS.makeDirectoryAsync(dir,{intermediates:true});
 try{
  const content=encode64(bytes);
  if((await FS.getInfoAsync(uri)).exists&&await FS.readAsStringAsync(uri,{encoding:FS.EncodingType.Base64})===content)return {uri,name};
  await FS.writeAsStringAsync(uri,content,{encoding:FS.EncodingType.Base64});
  if(await FS.readAsStringAsync(uri,{encoding:FS.EncodingType.Base64})!==content)throw new Error('Verifikasi file gagal.');
  return {uri,name};
 }catch(e){await FS.deleteAsync(dir,{idempotent:true}).catch(()=>{});throw e;}
}
export async function previewPDF(owner:string,reportId:string){
 const file=await reportPDF(owner,reportId);
 const Print=await import('expo-print');
 await Print.printAsync({uri:file.uri});
}
export async function sharePDF(owner:string,reportId:string){
 const Sharing=await import('expo-sharing');
 if(!await Sharing.isAvailableAsync())throw new Error('Menu bagikan tidak tersedia pada perangkat ini.');
 const file=await reportPDF(owner,reportId);
 await Sharing.shareAsync(file.uri,{mimeType:'application/pdf',UTI:'com.adobe.pdf',dialogTitle:'Bagikan Inspection Report'});
}
export async function clearPDFCache(owner:string){
 if(!FS.cacheDirectory)return;
 const ownerKey=await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256,owner);
 await FS.deleteAsync(FS.cacheDirectory+'engtest-pdf/'+ownerKey+'/',{idempotent:true});

}
export async function backupFile(owner:string){
 const dir=await chooseFolder();if(!dir)return null;
 const raw=await exportBackup(owner);
 const stamp=new Date().toISOString().replace(/[:.]/g,'-');
 return writeVerified(dir,'ENGTest-backup-'+stamp+'-'+Crypto.randomUUID().slice(0,8),'application/json',raw,FS.EncodingType.UTF8);
}
export async function chooseBackup():Promise<BackupFile[]|null>{
 const dir=await chooseFolder();if(!dir)return null;
 // External-storage Android providers expose the file name in the document URI.
 // Opaque IDs are offered as candidates; the selected content is verified before restore.
 const files=(await SAF.readDirectoryAsync(dir)).map(uri=>({uri,name:displayName(uri)}))
  .filter(f=>/\.json$/i.test(f.name)||/^[0-9]+$/.test(f.name))
  .sort((a,b)=>b.name.localeCompare(a.name));
 if(!files.length)throw new Error('Tidak ada file JSON backup. Pilih folder yang berisi backup ENGTest.');
 return files;
}
export async function readBackup(file:BackupFile){
 const info=await FS.getInfoAsync(file.uri);
 if(!info.exists||info.isDirectory||info.size>MAX_BACKUP_BYTES)throw new Error('File backup tidak tersedia atau melebihi 100 MiB.');
 const raw=await SAF.readAsStringAsync(file.uri,{encoding:FS.EncodingType.UTF8});
 await validateBackupFile(raw);
 return raw;
}
export {restoreBackup};
