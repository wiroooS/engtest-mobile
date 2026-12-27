import * as SQLite from 'expo-sqlite';
import * as Crypto from 'expo-crypto';
import {CATALOG,evaluate,summarize,inspectionStatus} from '@/core/catalog';
import {localProjectId,publishedCases,validateProject,type ProjectMaster} from '@/core/projectMaster';
import {clean} from '@/core/sheets';
import {unitKey} from '@/core/trainset';
import {validatePhoto} from '@/core/evidence';
import type {Dataset,Project,ProjectCase,Result,Sheet,TestCase,Unit,User,InspectionSnapshot,Signatory} from '@/core/types';

const connections=new Map<string,Promise<SQLite.SQLiteDatabase>>();
let tail:Promise<void>=Promise.resolve();
function write<T>(task:()=>Promise<T>):Promise<T>{
 const next=tail.then(task,task);tail=next.then(()=>undefined,()=>undefined);return next;
}
type DB=SQLite.SQLiteDatabase;
async function insertCase(tx:DB,c:ProjectCase,position:number){
 await tx.runAsync('INSERT INTO test_cases(id,payload) VALUES(?,?)',c.id,JSON.stringify(c));
 await tx.runAsync('INSERT INTO project_cases(id,sheet_id,section,code,position) VALUES(?,?,?,?,?)',c.id,c.sheet_id,c.section,c.code,position);
}
async function insertSheet(tx:DB,s:Sheet){
 await tx.runAsync('INSERT INTO sheets(id,unit_id,subsystem,title,document_no,revision,part_no,reference,tools,conditions,source_template) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
  s.id,s.unit_id,s.subsystem,s.title,s.document_no,s.revision,s.part_no,s.reference,s.tools,s.conditions,s.source_template);
}

async function migrateLegacy(tx:DB){
 if(await tx.getFirstAsync("SELECT name FROM app_migrations WHERE name='hierarchy-v130'"))return;
 const projects=await tx.getAllAsync<Project>('SELECT * FROM projects ORDER BY rowid');
 const legacy=await tx.getAllAsync<{id:string;payload:string}>('SELECT id,payload FROM test_cases ORDER BY id');
 for(const p of projects){
  const unitId=Crypto.randomUUID(),sheetId=Crypto.randomUUID();
  await tx.runAsync('INSERT INTO units(id,project_id,trainset,product_no) VALUES(?,?,?,?)',unitId,p.id,p.trainset,'');
  const sheet:Sheet={id:sheetId,unit_id:unitId,subsystem:'TCMS',title:'TCMS (data V1.2.x)',document_no:'DEMO-TCMS',revision:1,part_no:'',reference:'',tools:'',conditions:'',source_template:'legacy'};
  await insertSheet(tx,sheet);
  const mapping=new Map<string,string>();
  for(const [i,row] of legacy.entries()){
   const c=JSON.parse(row.payload) as TestCase;
   const id=Crypto.randomUUID();
   const item:ProjectCase={...c,id,code:row.id,sheet_id:sheetId,project_id:p.id,section:'Fungsi',marking:'',location:''};
   await insertCase(tx,item,i+1);mapping.set(row.id,id);
  }
  const results=await tx.getAllAsync<{id:string;test_case_id:string}>('SELECT id,test_case_id FROM test_results WHERE project_id=? ORDER BY executed_at ASC,rowid ASC',p.id);
  const attempts=new Map<string,number>();
  for(const r of results){
   const cid=mapping.get(r.test_case_id);if(!cid)throw new Error('Migrasi ditunda: test case asal tidak ditemukan.');
   const n=(attempts.get(cid)||0)+1;attempts.set(cid,n);
   await tx.runAsync('INSERT INTO result_context(result_id,case_id,attempt_no,engineer_name,ncr_ref) VALUES(?,?,?,?,?)',r.id,cid,n,'','');
  }
 }
 await tx.runAsync("INSERT INTO app_migrations(name) VALUES('hierarchy-v130')");
}

async function init(owner:string){
 const hash=await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256,owner);
 const db=await SQLite.openDatabaseAsync('engtest-b17-'+hash+'.db');
 await db.execAsync(`
 PRAGMA journal_mode=WAL;
 PRAGMA foreign_keys=ON;
 CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,name TEXT NOT NULL,email TEXT NOT NULL,slot INTEGER NOT NULL UNIQUE CHECK(slot=1));
 CREATE TABLE IF NOT EXISTS projects(id TEXT PRIMARY KEY,owner_id TEXT NOT NULL REFERENCES users(id),name TEXT NOT NULL,trainset TEXT NOT NULL,phase TEXT NOT NULL,revision INTEGER NOT NULL,archived INTEGER NOT NULL,created_at TEXT NOT NULL,updated_at TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS test_cases(id TEXT PRIMARY KEY,payload TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS test_results(id TEXT PRIMARY KEY,owner_id TEXT NOT NULL REFERENCES users(id),project_id TEXT NOT NULL REFERENCES projects(id),test_case_id TEXT NOT NULL REFERENCES test_cases(id),procedure_revision INTEGER NOT NULL,actual TEXT NOT NULL,status TEXT NOT NULL,note TEXT NOT NULL,executed_at TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS test_photos(result_id TEXT PRIMARY KEY REFERENCES test_results(id),jpeg_base64 TEXT NOT NULL);
 CREATE INDEX IF NOT EXISTS idx_project_owner ON projects(owner_id);
 CREATE INDEX IF NOT EXISTS idx_result_owner ON test_results(owner_id,project_id);
 CREATE TABLE IF NOT EXISTS units(id TEXT PRIMARY KEY,project_id TEXT NOT NULL REFERENCES projects(id),trainset TEXT NOT NULL,product_no TEXT NOT NULL COLLATE NOCASE,UNIQUE(project_id,trainset,product_no));
 CREATE TABLE IF NOT EXISTS sheets(id TEXT PRIMARY KEY,unit_id TEXT NOT NULL REFERENCES units(id),subsystem TEXT NOT NULL,title TEXT NOT NULL,document_no TEXT NOT NULL COLLATE NOCASE,revision INTEGER NOT NULL CHECK(revision>=0),part_no TEXT NOT NULL,reference TEXT NOT NULL,tools TEXT NOT NULL,conditions TEXT NOT NULL,source_template TEXT NOT NULL,UNIQUE(unit_id,document_no));
 CREATE TABLE IF NOT EXISTS project_cases(id TEXT PRIMARY KEY REFERENCES test_cases(id),sheet_id TEXT NOT NULL REFERENCES sheets(id),section TEXT NOT NULL COLLATE NOCASE,code TEXT NOT NULL COLLATE NOCASE,position INTEGER NOT NULL,UNIQUE(sheet_id,section,code));
 CREATE TABLE IF NOT EXISTS result_context(result_id TEXT PRIMARY KEY REFERENCES test_results(id),case_id TEXT NOT NULL REFERENCES project_cases(id),attempt_no INTEGER NOT NULL,engineer_name TEXT NOT NULL,ncr_ref TEXT NOT NULL,UNIQUE(case_id,attempt_no));
 CREATE TABLE IF NOT EXISTS result_observations(result_id TEXT PRIMARY KEY REFERENCES test_results(id),observed TEXT NOT NULL);
 CREATE INDEX IF NOT EXISTS idx_units_project ON units(project_id);
 CREATE INDEX IF NOT EXISTS idx_sheets_unit ON sheets(unit_id);
 CREATE INDEX IF NOT EXISTS idx_project_cases_sheet ON project_cases(sheet_id);
 CREATE TABLE IF NOT EXISTS inspection_reports(id TEXT PRIMARY KEY, sheet_id TEXT NOT NULL REFERENCES sheets(id), revision INTEGER NOT NULL, payload TEXT NOT NULL, UNIQUE(sheet_id,revision));
 CREATE TABLE IF NOT EXISTS inspection_amendments(sheet_id TEXT PRIMARY KEY REFERENCES sheets(id), previous_report_id TEXT NOT NULL REFERENCES inspection_reports(id), reason TEXT NOT NULL, opened_at TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS app_migrations(name TEXT PRIMARY KEY);
 `);
 await db.withExclusiveTransactionAsync(async tx=>{
  for(const c of CATALOG)await tx.runAsync('INSERT OR IGNORE INTO test_cases(id,payload) VALUES(?,?)',c.id,JSON.stringify(c));
  await migrateLegacy(tx);
 });
 return db;
}
export function database(owner:string){
 if(typeof owner!=='string'||!owner.trim()||owner.length>128)throw new Error('UID akun tidak valid.');
 let connection=connections.get(owner);
 if(!connection){
  connection=init(owner).catch(e=>{connections.delete(owner);throw e;});
  connections.set(owner,connection);
 }
 return connection;
}
export async function getProfile(owner:string):Promise<User|null>{
 const profile=await (await database(owner)).getFirstAsync<User>('SELECT id,name,email FROM users WHERE slot=1');
 if(profile&&profile.id!==owner)throw new Error('Pemilik data lokal tidak sesuai.');
 return profile;
}
export async function saveProfile(owner:string,input:{name:string;email:string}):Promise<User>{
 const name=input.name.trim(),email=input.email.trim();
 if(!name||name.length>120)throw new Error('Isi nama engineer (maksimal 120 karakter).');
 if(email.length>255||(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)))throw new Error('Format email tidak valid.');
 const db=await database(owner);
 return write(async()=>{
  let profile:User|undefined;
  await db.withExclusiveTransactionAsync(async tx=>{
   const existing=await tx.getFirstAsync<User>('SELECT id,name,email FROM users WHERE slot=1');
   if(existing&&existing.id!==owner)throw new Error('Pemilik profil tidak sesuai.');
   profile={id:owner,name,email};
   await tx.runAsync('INSERT INTO users(id,name,email,slot) VALUES(?,?,?,1) ON CONFLICT(slot) DO UPDATE SET name=excluded.name,email=excluded.email',profile.id,name,email);
  });
  if(!profile)throw new Error('Profil gagal disimpan.');return profile;
 });
}
export async function loadDataset(owner:string):Promise<Dataset>{
 const db=await database(owner);
 const [projects,units,sheets,results,cases,locked]=await Promise.all([
  db.getAllAsync<Project>('SELECT * FROM projects p WHERE owner_id=? AND EXISTS(SELECT 1 FROM units u WHERE u.project_id=p.id) ORDER BY updated_at DESC',owner),
  db.getAllAsync<Unit>('SELECT u.* FROM units u JOIN projects p ON p.id=u.project_id WHERE p.owner_id=? ORDER BY u.rowid',owner),
  db.getAllAsync<Sheet>('SELECT s.* FROM sheets s JOIN units u ON u.id=s.unit_id JOIN projects p ON p.id=u.project_id WHERE p.owner_id=? ORDER BY s.rowid',owner),
  db.getAllAsync<Result>('SELECT r.*,x.case_id,x.attempt_no,x.engineer_name,x.ncr_ref,COALESCE(o.observed,\'\') AS observed, EXISTS(SELECT 1 FROM test_photos ph WHERE ph.result_id=r.id) AS has_photo FROM test_results r JOIN result_context x ON x.result_id=r.id LEFT JOIN result_observations o ON o.result_id=r.id WHERE r.owner_id=? ORDER BY r.executed_at DESC,r.rowid DESC',owner),
  db.getAllAsync<{payload:string}>('SELECT t.payload FROM project_cases c JOIN test_cases t ON t.id=c.id JOIN sheets s ON s.id=c.sheet_id JOIN units u ON u.id=s.unit_id JOIN projects p ON p.id=u.project_id WHERE p.owner_id=? ORDER BY c.sheet_id,c.position,c.rowid',owner),
  db.getAllAsync<{sheet_id:string}>('SELECT DISTINCT r.sheet_id FROM inspection_reports r JOIN sheets s ON s.id=r.sheet_id JOIN units u ON u.id=s.unit_id JOIN projects p ON p.id=u.project_id WHERE p.owner_id=? AND NOT EXISTS(SELECT 1 FROM inspection_amendments a WHERE a.sheet_id=r.sheet_id)',owner)]);
 return {projects,units,sheets,results,cases:cases.map(c=>JSON.parse(c.payload) as ProjectCase),locked_sheets:locked.map(r=>r.sheet_id)};
}
async function requireProject(tx:DB,owner:string,pid:string){
 const project=await tx.getFirstAsync<Project>('SELECT * FROM projects WHERE id=? AND owner_id=? AND archived=0',pid,owner);
 if(!project)throw new Error('Project tidak tersedia atau diarsipkan.');return project;
}
async function requireUnit(tx:DB,owner:string,uid:string){
 const unit=await tx.getFirstAsync<Unit>('SELECT u.* FROM units u JOIN projects p ON p.id=u.project_id WHERE u.id=? AND p.owner_id=? AND p.archived=0',uid,owner);
 if(!unit)throw new Error('Unit tidak tersedia.');return unit;
}
async function requireSheet(tx:DB,owner:string,sid:string){
 const sheet=await tx.getFirstAsync<Sheet>('SELECT s.* FROM sheets s JOIN units u ON u.id=s.unit_id JOIN projects p ON p.id=u.project_id WHERE s.id=? AND p.owner_id=? AND p.archived=0',sid,owner);
 if(!sheet)throw new Error('Form tidak tersedia.');return sheet;
}
export async function saveResult(owner:string,projectId:string,caseId:string,actual:string,note:string,photo:string|null=null,ncr='',observed=''){
 if(photo!==null)validatePhoto(photo);
 const remark=clean(note,'Catatan',1000),ncrRef=clean(ncr,'Referensi NCR',120),db=await database(owner);
 await write(()=>db.withExclusiveTransactionAsync(async tx=>{
  await requireProject(tx,owner,projectId);
  const row=await tx.getFirstAsync<{payload:string}>('SELECT t.payload FROM test_cases t JOIN project_cases c ON c.id=t.id JOIN sheets s ON s.id=c.sheet_id JOIN units u ON u.id=s.unit_id WHERE t.id=? AND u.project_id=?',caseId,projectId);
  if(!row)throw new Error('Test item tidak tersedia pada project ini.');
  const c=JSON.parse(row.payload) as ProjectCase,status=evaluate(c,actual);
  if(await tx.getFirstAsync("SELECT id FROM inspection_reports WHERE sheet_id=? AND NOT EXISTS(SELECT 1 FROM inspection_amendments a WHERE a.sheet_id=inspection_reports.sheet_id) LIMIT 1",c.sheet_id))throw new Error("Form telah difinalisasi.");
  if(c.source?.conditional&&!await tx.getFirstAsync("SELECT r.id FROM test_results r JOIN result_context x ON x.result_id=r.id JOIN project_cases pc ON pc.id=x.case_id JOIN test_cases tc ON tc.id=pc.id WHERE pc.sheet_id=? AND r.status='FAIL' AND COALESCE(json_extract(tc.payload,'$.source.conditional'),0)=0 LIMIT 1",c.sheet_id))throw new Error('Diagnostik kondisional dapat dicatat setelah temuan NOK pada form.');
  if(!status||actual.length>80)throw new Error('Hasil pengujian tidak valid.');
  const observation=clean(observed,'Hasil aktual / pengukuran',1000);
  if(c.source?.fields?.length){const lines=observation.split('\n');if(lines.length!==c.source.fields.length||c.source.fields.some((f,i)=>!lines[i]?.startsWith(f+': ')||!lines[i].slice(f.length+2).trim()))throw new Error('Isi seluruh versi software.');}
  if(status==='FAIL'&&!remark)throw new Error('Catatan temuan wajib untuk NOK.');
  const user=await tx.getFirstAsync<User>('SELECT id,name,email FROM users WHERE id=?',owner);
  if(!user)throw new Error('Profil tidak tersedia.');
  const next=await tx.getFirstAsync<{n:number}>('SELECT COALESCE(MAX(attempt_no),0)+1 AS n FROM result_context WHERE case_id=?',caseId);
  const resultId=Crypto.randomUUID();
  await tx.runAsync('INSERT INTO test_results(id,owner_id,project_id,test_case_id,procedure_revision,actual,status,note,executed_at) VALUES(?,?,?,?,?,?,?,?,?)',resultId,owner,projectId,caseId,c.revision,c.kind==='number'?actual.trim().replace(',','.'):actual.trim(),status,remark,new Date().toISOString());
  // Save the attempt, identity snapshot and optional evidence atomically.
  await tx.runAsync('INSERT INTO result_context(result_id,case_id,attempt_no,engineer_name,ncr_ref) VALUES(?,?,?,?,?)',resultId,caseId,next!.n,user.name,status==='FAIL'?ncrRef:'');
  if(observation)await tx.runAsync('INSERT INTO result_observations(result_id,observed) VALUES(?,?)',resultId,observation);
  if(photo!==null)await tx.runAsync('INSERT INTO test_photos(result_id,jpeg_base64) VALUES(?,?)',resultId,photo);
 }));
}
export async function getResultPhoto(owner:string,resultId:string):Promise<string|null>{
 const db=await database(owner);const row=await db.getFirstAsync<{jpeg_base64:string}>('SELECT p.jpeg_base64 FROM test_photos p JOIN test_results r ON r.id=p.result_id WHERE r.owner_id=? AND r.id=?',owner,resultId);return row?.jpeg_base64??null;
}

export async function registerQCUnit(owner:string,trainset:string,product:string,published:ProjectMaster){
 const master=validateProject(published,true);if(master.revision<1)throw Error('Project belum dipublikasikan QE.');
 const trainsetNo=clean(trainset,'Trainset',80,true),productNo=clean(product,'Product no.',80,true);
 if(!master.trainsets.some(x=>x.toLocaleLowerCase('id')===trainsetNo.toLocaleLowerCase('id')))throw Error('Trainset belum ditetapkan QE. Muat ulang project.');
 if(!master.unitInventory.some(x=>unitKey(x.trainset,x.productNo)===unitKey(trainsetNo,productNo)))throw Error('Nomor unit belum ditetapkan QE. Muat ulang project.');
 const db=await database(owner),pid=localProjectId(master.id),id=Crypto.randomUUID(),now=new Date().toISOString();
 await write(()=>db.withExclusiveTransactionAsync(async tx=>{
 const existing=await tx.getFirstAsync<Project>('SELECT * FROM projects WHERE id=?',pid);
 if(existing&&existing.owner_id!==owner)throw Error('Project tidak dimiliki akun.');
 if(existing&&existing.revision>master.revision)throw Error('Master project lebih lama dari rekaman lokal.');
 if(existing)await tx.runAsync('UPDATE projects SET name=?,phase=?,revision=?,updated_at=? WHERE id=? AND owner_id=?',master.name,master.phase,master.revision,now,pid,owner);
 else await tx.runAsync('INSERT INTO projects(id,owner_id,name,trainset,phase,revision,archived,created_at,updated_at) VALUES(?,?,?,?,?,?,0,?,?)',pid,owner,master.name,'',master.phase,master.revision,now,now);
 await requireProject(tx,owner,pid);
 if(await tx.getFirstAsync('SELECT id FROM units WHERE project_id=? AND trainset=? COLLATE NOCASE AND product_no=? COLLATE NOCASE',pid,trainsetNo,productNo))throw new Error('Unit sudah terdaftar.');
 await tx.runAsync('INSERT INTO units(id,project_id,trainset,product_no) VALUES(?,?,?,?)',id,pid,trainsetNo,productNo);
 for(const f of master.forms){
 const sheet:Sheet={id:Crypto.randomUUID(),unit_id:id,subsystem:f.subsystem,title:f.title,document_no:f.document_no,revision:f.revision,part_no:'',reference:master.name,tools:'',conditions:'',source_template:'qe-project:'+master.id+':'+f.id+'@'+master.revision};
 await insertSheet(tx,sheet);
 for(const [i,c] of publishedCases(f,sheet,pid,()=>Crypto.randomUUID()).entries())await insertCase(tx,c,i+1);
 }
 }));return id;
}

export type {Signatory} from '@/core/types';
function validateSignatory(input:Signatory):Signatory{
 const date=clean(input.date,'Tanggal',10,true);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||Number.isNaN(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)throw new Error('Tanggal tidak valid.');
 return {name:clean(input.name,'Nama pengesah',120,true),nip:clean(input.nip,'NIP',40,true),position:clean(input.position,'Jabatan',100,true),date};
}
export async function finalizeInspection(owner:string,sid:string,tools:string,checked:Signatory,approved:Signatory){
 checked=validateSignatory(checked);approved=validateSignatory(approved);
 if(checked.date>approved.date)throw new Error('Tanggal approval sebelum pemeriksaan.');
 tools=clean(tools,'Alat ukur atau keterangan N/A',1500,true);
 const db=await database(owner);return write(async()=>{let id='';await db.withExclusiveTransactionAsync(async tx=>{
 const sheet=await requireSheet(tx,owner,sid);const unit=await requireUnit(tx,owner,sheet.unit_id);
 const previous=await tx.getFirstAsync<{id:string;revision:number}>('SELECT id,revision FROM inspection_reports WHERE sheet_id=? ORDER BY revision DESC LIMIT 1',sid);
 const amendment=await tx.getFirstAsync<{previous_report_id:string;reason:string;opened_at:string}>('SELECT * FROM inspection_amendments WHERE sheet_id=?',sid);
 if(previous&&amendment?.previous_report_id!==previous.id)throw new Error('Form sudah final.');
 const revision=(previous?.revision??0)+1;
 const items=(await tx.getAllAsync<{payload:string}>('SELECT t.payload FROM project_cases c JOIN test_cases t ON t.id=c.id WHERE c.sheet_id=? ORDER BY c.position',sid)).map(r=>JSON.parse(r.payload) as ProjectCase);
 const records=await tx.getAllAsync<Result>('SELECT r.*,x.case_id,x.attempt_no,x.engineer_name,x.ncr_ref,COALESCE(o.observed,\'\') AS observed, EXISTS(SELECT 1 FROM test_photos ph WHERE ph.result_id=r.id) AS has_photo FROM test_results r JOIN result_context x ON x.result_id=r.id JOIN project_cases c ON c.id=x.case_id LEFT JOIN result_observations o ON o.result_id=r.id WHERE c.sheet_id=? ORDER BY x.attempt_no DESC',sid);
 const stats=summarize(items,records,unit.project_id);if(!stats.total||stats.pending)throw new Error('Checklist wajib belum lengkap.');
 const status=inspectionStatus(stats);id=Crypto.randomUUID();
 await tx.runAsync('INSERT INTO inspection_reports(id,sheet_id,revision,payload) VALUES(?,?,?,?)',id,sid,revision,JSON.stringify({id,revision,amendment,sheet,unit,items,records,tools,checked,approved,status,created_at:new Date().toISOString()}));
 await tx.runAsync('DELETE FROM inspection_amendments WHERE sheet_id=?',sid);
 });return id;});
}
export async function listInspectionReports(owner:string){return (await database(owner)).getAllAsync<{id:string;sheet_id:string;payload:string;revision:number;amendment_open:number}>('SELECT r.id,r.sheet_id,r.payload,r.revision,EXISTS(SELECT 1 FROM inspection_amendments a WHERE a.sheet_id=r.sheet_id) AS amendment_open FROM inspection_reports r JOIN sheets s ON s.id=r.sheet_id JOIN units u ON u.id=s.unit_id JOIN projects p ON p.id=u.project_id WHERE p.owner_id=? ORDER BY r.rowid DESC',owner);}

export async function getInspectionSnapshot(owner:string,id:string):Promise<InspectionSnapshot>{
 const row=await (await database(owner)).getFirstAsync<{id:string;sheet_id:string;revision:number;payload:string}>('SELECT r.id,r.sheet_id,r.revision,r.payload FROM inspection_reports r JOIN sheets s ON s.id=r.sheet_id JOIN units u ON u.id=s.unit_id JOIN projects p ON p.id=u.project_id WHERE r.id=? AND p.owner_id=?',id,owner);
 if(!row)throw new Error('Laporan tidak tersedia.');
 const record=JSON.parse(row.payload) as InspectionSnapshot;
 if(record.id!==row.id||record.revision!==row.revision||record.sheet?.id!==row.sheet_id||!Array.isArray(record.items)||!Array.isArray(record.records))throw new Error('Snapshot laporan tidak valid.');
 return record;
}
export async function openAmendment(owner:string,sid:string,reason:string){
 const note=clean(reason,'Alasan amendemen',1000,true),db=await database(owner);
 await write(()=>db.withExclusiveTransactionAsync(async tx=>{
 await requireSheet(tx,owner,sid);
 const previous=await tx.getFirstAsync<{id:string}>('SELECT id FROM inspection_reports WHERE sheet_id=? ORDER BY revision DESC LIMIT 1',sid);
 if(!previous)throw new Error('Belum ada laporan final.');
 if(await tx.getFirstAsync('SELECT sheet_id FROM inspection_amendments WHERE sheet_id=?',sid))throw new Error('Amendemen masih terbuka.');
 await tx.runAsync('INSERT INTO inspection_amendments(sheet_id,previous_report_id,reason,opened_at) VALUES(?,?,?,?)',sid,previous.id,note,new Date().toISOString());
 }));
}

export const MAX_BACKUP_BYTES=100*1024*1024;
const backupTables=['users','projects','test_cases','units','sheets','project_cases','test_results','result_context','result_observations','test_photos','inspection_reports','inspection_amendments','app_migrations'] as const;
function backupSize(text:string){
 let size=0;for(let i=0;i<text.length;i++){const c=text.charCodeAt(i);size+=c<0x80?1:c<0x800?2:c>=0xd800&&c<=0xdbff&&i+1<text.length&&text.charCodeAt(i+1)>=0xdc00&&text.charCodeAt(i+1)<=0xdfff?(i++,4):3;if(size>MAX_BACKUP_BYTES)throw new Error('Backup melebihi 100 MiB.');}
}
export async function exportBackup(owner:string){
 const db=await database(owner);return write(async()=>{
  let payload='';
  await db.withExclusiveTransactionAsync(async tx=>{
   const tables:Record<string,unknown>={};
   for(const t of backupTables)tables[t]=await tx.getAllAsync(`SELECT * FROM ${t}`);
   payload=JSON.stringify({format:'ENGTest-backup-1',tables});backupSize(payload);
  });
  const raw=JSON.stringify({payload,sha256:await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256,payload)});
  backupSize(raw);return raw;
 });
}
async function parseBackup(raw:string){
 backupSize(raw);
 let envelope:any;try{envelope=JSON.parse(raw);}catch{throw new Error('Format backup tidak sesuai.');}
 if(!envelope||typeof envelope.payload!=='string'||typeof envelope.sha256!=='string'||! /^[a-f0-9]{64}$/.test(envelope.sha256)||await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256,envelope.payload)!==envelope.sha256)throw new Error('Integritas backup gagal.');
 let data:any;try{data=JSON.parse(envelope.payload);}catch{throw new Error('Format backup tidak sesuai.');}
 if(!data||data.format!=='ENGTest-backup-1'||!data.tables||typeof data.tables!=='object'||Object.keys(data.tables).length!==backupTables.length||backupTables.some(t=>!Array.isArray(data.tables[t]))||data.tables.users.length!==1)throw new Error('Format backup tidak sesuai.');
 return data;
}
export async function validateBackupFile(raw:string){await parseBackup(raw);}
export async function restoreBackup(owner:string,raw:string){
 const data=await parseBackup(raw);
 if(data.tables.users[0]?.id!==owner)throw new Error('Backup tidak dimiliki akun ini. Backup memerlukan migrasi terotorisasi.');
 const db=await database(owner);await write(()=>db.withExclusiveTransactionAsync(async tx=>{
  if(await tx.getFirstAsync('SELECT id FROM test_results LIMIT 1')||await tx.getFirstAsync('SELECT id FROM units LIMIT 1')||await tx.getFirstAsync('SELECT id FROM inspection_reports LIMIT 1'))throw new Error('Restore hanya pada perangkat tanpa unit atau hasil inspeksi.');
  for(const t of [...backupTables].reverse())await tx.runAsync(`DELETE FROM ${t}`);
  for(const t of backupTables){
   const cols=(await tx.getAllAsync<{name:string}>(`PRAGMA table_info(${t})`)).map(c=>c.name);
   for(const row of data.tables[t]){
    if(!row||typeof row!=='object'||Array.isArray(row)||Object.keys(row).length!==cols.length||cols.some(c=>!Object.prototype.hasOwnProperty.call(row,c)||!['string','number'].includes(typeof row[c])||typeof row[c]==='number'&&!Number.isSafeInteger(row[c])))throw new Error('Kolom backup tidak sesuai.');
    await tx.runAsync(`INSERT INTO ${t} (${cols.join(',')}) VALUES (${cols.map(()=>'?').join(',')})`,...cols.map(c=>row[c]));
   }
  }
  if((await tx.getAllAsync('PRAGMA foreign_key_check')).length)throw new Error('Relasi backup tidak valid.');
 }));
}
