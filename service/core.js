// Optional service prototype; trusted adapter supplies lock and durable storage.
function MemoryMergeService(store,cfg,requested,preflight){
 "use strict";
 const req=(v,e)=>{if(!v)throw Error(e);};
 const id=v=>typeof v==="string"&&/^[A-Za-z0-9_-]{1,128}$/.test(v);
 const obj=v=>v&&typeof v==="object"&&!Array.isArray(v);
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 const canonical=v=>JSON.stringify((function sort(x){return Array.isArray(x)?x.map(sort):obj(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,sort(x[k])])):x;})(v));
 const same=(a,b)=>canonical(a)===canonical(b);
 const J="# Service merge journal v1\n", R="# Service merge receipt v1\n", empty="# Reserved service receipt — not merged\n";
 const pack=(h,x)=>h+JSON.stringify(x)+"\n";
 const read=k=>store.read(k);
 function write(k,v){store.write(k,v);req(read(k)===v,"READBACK_MISMATCH");}
 function unpack(v,h){req(typeof v==="string"&&v.startsWith(h),"BAD_STATE_FORMAT");let x;try{x=JSON.parse(v.slice(h.length));}catch{throw Error("BAD_STATE_JSON");}req(obj(x),"BAD_STATE_OBJECT");return x;}
 function field(v,k){const a=v.split("\n").filter(x=>x.startsWith("- "+k+": "));req(a.length===1,"PROJECT_FIELD_"+k);return a[0].slice(k.length+4);}
 function set(v,k,x){field(v,k);return v.split("\n").map(s=>s.startsWith("- "+k+": ")?"- "+k+": "+x:s).join("\n");}
 function validate(p){
  req(obj(p)&&id(p.bundleId)&&id(p.mrId)&&p.projectId===cfg.projectId,"PLAN_ID");
  req(Number.isSafeInteger(p.baseRevision)&&p.baseRevision>=0&&p.baseRevision<Number.MAX_SAFE_INTEGER,"PLAN_REVISION");
  req(typeof p.timestamp==="string"&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(p.timestamp)&&!isNaN(Date.parse(p.timestamp)),"PLAN_TIMESTAMP");
  req(typeof p.projectBefore==="string"&&Array.isArray(p.targets)&&p.targets.length<=20&&obj(p.mapping)&&canonical(p).length<=200000,"PLAN_SHAPE");
  req(id(cfg.projectFileId)&&id(cfg.journalFileId)&&cfg.projectFileId!==cfg.journalFileId&&obj(cfg.targets),"BAD_CONFIG");
  const seen=new Set([cfg.projectFileId,cfg.journalFileId]),paths=new Set();
  for(const t of p.targets){
   req(obj(t)&&typeof t.path==="string"&&/^context\/(?:domain\/)?[a-z0-9][a-z0-9_-]*\.md$/.test(t.path)&&!["context/project.md","context/sync-journal.md"].includes(t.path)&&own(cfg.targets,t.path)&&cfg.targets[t.path]===t.id&&id(t.id)&&!seen.has(t.id)&&!paths.has(t.path),"TARGET_NOT_ALLOWED");
   req(typeof t.before==="string"&&typeof t.after==="string"&&t.before!==t.after,"TARGET_CONTENT");seen.add(t.id);paths.add(t.path);
  }
  for(const [tmp,formal] of Object.entries(p.mapping))req(/^TMP-[A-Za-z0-9_-]+$/.test(tmp)&&/^[A-Z][A-Z0-9_-]*-\d+$/.test(formal),"BAD_MAPPING");
  if(p.authorization!==undefined){const a=p.authorization;req(obj(a)&&Object.keys(a).length===6&&a.kind==="CONDITIONAL_EVIDENCE_V1"&&id(a.policyId)&&["policyDigest","requestDigest","responseDigest","attestationDigest"].every(k=>typeof a[k]==="string"&&/^[0-9a-f]{64}$/.test(a[k]))&&p.targets.length===1&&p.targets[0].path==="context/evidence.md","BAD_AUTHORIZATION");}
  const base=p.projectBefore;
  req(field(base,"project_id")===cfg.projectId,"PROJECT_MISMATCH");
  req(field(base,"memory_protocol")==="branch-v1"&&field(base,"merge_mode")==="ENFORCED_SERVICE"&&field(base,"status")==="INITIALIZED"&&field(base,"sync_state")==="CLEAN","PROJECT_NOT_ENABLED");
  req(/^(0|[1-9]\d*)$/.test(field(base,"revision"))&&Number(field(base,"revision"))===p.baseRevision,"BASE_REVISION");
  req(field(base,"last_batch_id")!==p.bundleId,"BATCH_ALREADY_BASE");
  const progress=set(set(base,"sync_state","IN_PROGRESS"),"last_batch_id",p.bundleId),resultRevision=p.baseRevision+Number(p.targets.length>0);
  const after=set(set(set(progress,"sync_state","CLEAN"),"revision",String(resultRevision)),"last_updated",p.timestamp);
  const slot=store.receiptSlot(p.bundleId);
  req(id(slot)&&!seen.has(slot)&&!Object.values(cfg.targets).includes(slot),"BAD_RECEIPT_SLOT");
  return {base,progress,after,resultRevision,slot,digest:store.digest(canonical(p))};
 }
 const journal=x=>write(cfg.journalFileId,pack(J,x));
 const assertTargets=(p,k)=>{for(const t of p.targets)req(read(t.id)===t[k],"TARGET_CHANGED");};
 if(!store.tryLock())return {status:"BUSY"};
 try{
  req(cfg.enabled===true&&id(cfg.projectId),"SERVICE_DISABLED");
  let j=unpack(read(cfg.journalFileId),J);req(["IDLE","PENDING","COMPLETED"].includes(j.state),"BAD_JOURNAL_STATE");
  let p=requested;
  if(j.state==="PENDING"){req(obj(j.plan),"MISSING_RECOVERY_PLAN");if(p&&!same(p,j.plan))return {status:"RECOVERY_REQUIRED",bundleId:j.plan.bundleId};p=j.plan;}
  else if(!p)return {status:"NOTHING_TO_RECOVER"};
  const v=validate(p);
  const expected={projectId:cfg.projectId,bundleId:p.bundleId,mrId:p.mrId,batchId:p.bundleId,baseRevision:p.baseRevision,resultRevision:v.resultRevision,planDigest:v.digest,targets:p.targets.map(t=>({path:t.path,id:t.id})),mapping:p.mapping,outcome:p.targets.length?"MERGED":"NO_OP",...(p.authorization?{authorization:p.authorization}:{})};
  const existing=read(v.slot);
  if(j.state!=="PENDING"){
   if(existing!==empty){
    const r=unpack(existing,R);req(same(r,expected),"RECEIPT_CONFLICT");
    const c=read(cfg.projectFileId);
    req(field(c,"project_id")===cfg.projectId&&field(c,"sync_state")==="CLEAN"&&/^(0|[1-9]\d*)$/.test(field(c,"revision"))&&Number(field(c,"revision"))>=r.resultRevision,"RECEIPT_STATE_CONFLICT");
    return {status:"ALREADY_MERGED",receipt:r};
   }
   req(p.authorization===undefined||typeof preflight==="function","CONDITIONAL_PREFLIGHT_REQUIRED");
   req(read(cfg.projectFileId)===v.base,"STALE_PROJECT");assertTargets(p,"before");
   if(preflight!==undefined){req(typeof preflight==="function","BAD_PREFLIGHT");preflight(p);req(read(cfg.projectFileId)===v.base,"STALE_PROJECT");assertTargets(p,"before");}
   j={state:"PENDING",plan:p,digest:v.digest,slot:v.slot};journal(j);
  }else req(j.digest===v.digest&&j.slot===v.slot,"RECOVERY_PLAN_CHANGED");
  let current=read(cfg.projectFileId);
  if(current===v.base){assertTargets(p,"before");req(read(v.slot)===empty,"PREMATURE_RECEIPT");write(cfg.projectFileId,v.progress);current=v.progress;}
  if(current===v.progress){
   req(read(v.slot)===empty,"PREMATURE_RECEIPT");const verified=new Set();
   for(const t of p.targets){
    req(read(cfg.projectFileId)===v.progress,"PROJECT_CHANGED");
    for(const other of p.targets){const c=read(other.id);req(verified.has(other.id)?c===other.after:(c===other.before||c===other.after),"TARGET_CHANGED");}
    const actual=read(t.id);if(actual===t.before)write(t.id,t.after);else req(actual===t.after,"TARGET_CHANGED");verified.add(t.id);
   }
   assertTargets(p,"after");req(read(cfg.projectFileId)===v.progress,"PROJECT_CHANGED");write(cfg.projectFileId,v.after);current=v.after;
  }
  req(current===v.after&&read(cfg.projectFileId)===v.after,"PROJECT_CHANGED");assertTargets(p,"after");
  const r=read(v.slot);if(r===empty)write(v.slot,pack(R,expected));else req(same(unpack(r,R),expected),"RECEIPT_CONFLICT");
  assertTargets(p,"after");req(read(cfg.projectFileId)===v.after,"PROJECT_CHANGED");req(same(unpack(read(v.slot),R),expected),"RECEIPT_CONFLICT");
  journal({state:"COMPLETED",bundleId:p.bundleId,digest:v.digest,slot:v.slot,resultRevision:v.resultRevision});
  return {status:"MERGED",receipt:expected};
 }finally{store.releaseLock();}
}
if(typeof module!=='undefined')module.exports={MemoryMergeService};
