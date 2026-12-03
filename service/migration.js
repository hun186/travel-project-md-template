function BuildFormatMigration(input,parse,digest){
 const req=(v,e)=>{if(!v)throw Error(e)},obj=x=>x&&typeof x==="object"&&!Array.isArray(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
 const canonical=x=>JSON.stringify((function sort(v){return Array.isArray(v)?v.map(sort):obj(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sort(v[k])])):v})(x));
 req(obj(input)&&id(input.projectId)&&id(input.migrationId)&&id(input.projectFileId)&&id(input.syncJournalId)&&id(input.migrationJournalId)&&new Set([input.projectFileId,input.syncJournalId,input.migrationJournalId]).size===3&&typeof input.projectText==="string"&&typeof input.syncJournalText==="string"&&input.registryComplete===true&&input.legacyJournalVerifiedClean===true&&obj(input.files)&&Array.isArray(input.retiredIds),"MIGRATION_INPUT");
 req(typeof input.timestamp==="string"&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(input.timestamp)&&Number.isFinite(Date.parse(input.timestamp)),"MIGRATION_TIMESTAMP");
 const field=k=>{const a=input.projectText.split("\n").filter(l=>l.startsWith("- "+k+": "));req(a.length===1,"PROJECT_FIELD");return a[0].slice(k.length+4)};
 const rev=Number(field("revision"));
 req(field("project_id")===input.projectId&&field("status")==="INITIALIZED"&&field("memory_protocol")==="branch-v1"&&field("merge_mode")==="SUBMIT_ONLY"&&field("sync_state")==="CLEAN"&&/^(0|[1-9]\d*)$/.test(field("revision"))&&Number.isSafeInteger(rev)&&rev<Number.MAX_SAFE_INTEGER-1,"MIGRATION_PROJECT_STATE");
 field("last_updated");field("last_batch_id");
 // Service journals are never converted or recovered by this format tool.
 req(!input.syncJournalText.startsWith("# Service merge journal v1\n"),"SERVICE_JOURNAL_UNSUPPORTED");
 const entries=Object.entries(input.files).sort(([a],[b])=>a<b?-1:a>b?1:0),ids=new Set([input.projectFileId,input.syncJournalId,input.migrationJournalId]),normalized={},targets=[],backup=[];
 req(entries.length>0&&entries.length<=50,"MIGRATION_FILE_LIMIT");
 const row=l=>l.startsWith("|")&&l.endsWith("|")?l.slice(1,-1).split("|").map(x=>x.trim()):null;
 for(const [path,f] of entries){
  req(obj(f)&&id(f.id)&&!ids.has(f.id)&&typeof f.text==="string"&&f.text.length<=200000&&Array.isArray(f.columns),"MIGRATION_FILE");ids.add(f.id);
  let text=f.text;
  try{parse({files:{[path]:f},retiredIds:input.retiredIds})}
  catch(e){
   req(e.message==="TABLE_ROW","UNSUPPORTED_TABLE:"+path);
   const lines=text.split("\n"),hits=lines.map((l,i)=>({i,c:row(l)})).filter(x=>x.c?.length===f.columns.length&&x.c.every(v=>v==="—"));
   req(hits.length===1,"NOT_EMPTY_PLACEHOLDER:"+path);
   const i=hits[0].i,head=row(lines[i-2]||""),sep=row(lines[i-1]||"");
   req(canonical(head)===canonical(f.columns)&&sep?.length===head.length&&sep.every(x=>/^:?-{3,}:?$/.test(x))&&!(lines[i+1]||"").startsWith("|"),"NOT_EMPTY_PLACEHOLDER:"+path);
   text=lines.filter((_,n)=>n!==i).join("\n");
   parse({files:{[path]:{...f,text}},retiredIds:input.retiredIds});
  }
  normalized[path]={...f,text};backup.push({path,id:f.id,digest:digest(f.text),text:f.text});
  if(text!==f.text)targets.push({path,id:f.id,before:f.text,after:text});
 }
 const registry=parse({files:normalized,retiredIds:input.retiredIds}),numeric=new Set();
 for(const x of registry.reserved){const m=/^([A-Z][A-Z0-9_]*)-(\d+)$/.exec(x),n=Number(m?.[2]);req(m&&Number.isSafeInteger(n)&&n>0&&!numeric.has(m[1]+"-"+n),"NUMERIC_ID_ALIAS");numeric.add(m[1]+"-"+n)}
 const project=(revision,state)=>input.projectText.replace(/^- revision: .*$/m,"- revision: "+revision).replace(/^- sync_state: .*$/m,"- sync_state: "+state).replace(/^- last_updated: .*$/m,"- last_updated: "+input.timestamp);
 const plan={format:"memory-format-migration-v1",projectId:input.projectId,migrationId:input.migrationId,projectFileId:input.projectFileId,syncJournalId:input.syncJournalId,migrationJournalId:input.migrationJournalId,baseRevision:rev,projectBefore:input.projectText,projectDuring:project(rev,"IN_PROGRESS"),projectAfter:project(rev+1,"CLEAN"),projectRollbackDuring:project(rev+1,"IN_PROGRESS"),projectRollbackAfter:project(rev+2,"CLEAN"),syncJournalDigest:digest(input.syncJournalText),targets,backup,activeIds:[...registry.locations.keys()].sort(),retiredIds:[...input.retiredIds].sort()};
 req(canonical(plan).length<=1000000,"MIGRATION_SIZE");
 return {status:targets.length?"REVIEW_REQUIRED":"NO_CHANGE",plan,digest:digest(canonical(plan)),changes:targets.map(t=>({path:t.path,id:t.id,beforeDigest:digest(t.before),afterDigest:digest(t.after)}))};
}
function ExecuteFormatMigration(io,input,approved,action,parse){
 // io is a trusted maintenance adapter; no real Drive adapter shipped.
 const req=(v,e)=>{if(!v)throw Error(e)},obj=x=>x&&typeof x==="object"&&!Array.isArray(x);
 const canonical=x=>JSON.stringify((function sort(v){return Array.isArray(v)?v.map(sort):obj(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sort(v[k])])):v})(x));
 const equal=(a,b)=>canonical(a)===canonical(b);
 req(["APPLY","ROLLBACK"].includes(action),"MIGRATION_ACTION");
 if(!io.tryLock())return {status:"BUSY"};
 try{
  req(io.maintenanceVerified()===true,"MAINTENANCE_REQUIRED");
  const draft=BuildFormatMigration(input,parse,v=>io.digest(v)),p=draft.plan;
  req(approved?.format===(action==="APPLY"?"owner-format-migration-approval-v1":"owner-format-migration-rollback-v1")&&approved.approved===true&&approved.planDigest===draft.digest&&approved.projectId===p.projectId&&approved.migrationId===p.migrationId,"MIGRATION_APPROVAL");
  if(!p.targets.length)return {status:"NO_CHANGE"};
  const journalId=p.migrationJournalId,read=io.read.bind(io);
  const write=(id,v)=>{io.write(id,v);req(read(id)===v,"MIGRATION_READBACK")};
  const encode=x=>canonical(x),record=state=>({format:"memory-format-migration-journal-v1",state,planDigest:draft.digest,plan:p});
  const j=JSON.parse(read(journalId)),state=j.state;
  req(j.format==="memory-format-migration-journal-v1"&&(state==="EMPTY"?equal(j,{format:j.format,state}):equal(j,record(state))),"MIGRATION_JOURNAL");
  req(["EMPTY","APPLYING","APPLIED","ROLLING_BACK","ROLLED_BACK"].includes(state),"MIGRATION_JOURNAL_STATE");
  req(io.digest(read(p.syncJournalId))===p.syncJournalDigest,"SYNC_JOURNAL_CHANGED");
  const forward=action==="APPLY",source=forward?p.projectBefore:p.projectAfter,during=forward?p.projectDuring:p.projectRollbackDuring,final=forward?p.projectAfter:p.projectRollbackAfter,begin=forward?"EMPTY":"APPLIED",pending=forward?"APPLYING":"ROLLING_BACK",complete=forward?"APPLIED":"ROLLED_BACK";
  const by=new Map(p.targets.map(t=>[t.id,t])),before=t=>forward?t.before:t.after,after=t=>forward?t.after:t.before;
  function check(allowMixed){
   req(io.maintenanceVerified()===true&&io.digest(read(p.syncJournalId))===p.syncJournalDigest,"MAINTENANCE_OR_JOURNAL_CHANGED");
   for(const b of p.backup){const t=by.get(b.id),v=read(b.id);req(t?(v===after(t)||allowMixed&&v===before(t)):v===b.text,"MIGRATION_TARGET_CHANGED");}
  }
  if(state===complete){req(read(p.projectFileId)===final,"MIGRATION_PROJECT_CHANGED");check(false);return {status:complete};}
  req(state===begin||state===pending,"MIGRATION_WRONG_STATE");
  const live=read(p.projectFileId);
  if(state===begin){
   req(live===source,"MIGRATION_PROJECT_CHANGED");
   for(const b of p.backup){const t=by.get(b.id);req(read(b.id)===(t?before(t):b.text),"MIGRATION_TARGET_CHANGED");}
   write(journalId,encode(record(pending)));
  }else req([source,during,final].includes(live),"MIGRATION_PROJECT_CHANGED");
  check(live!==final);
  if(live===source){for(const t of p.targets)req(read(t.id)===before(t),"MIGRATION_TARGET_CHANGED");write(p.projectFileId,during);}
  if(live!==final){
   for(const t of p.targets){check(true);req(read(p.projectFileId)===during&&read(journalId)===encode(record(pending)),"MIGRATION_MARKER_CHANGED");if(read(t.id)===before(t))write(t.id,after(t));}
   check(false);req(read(p.projectFileId)===during,"MIGRATION_PROJECT_CHANGED");write(p.projectFileId,final);
  }
  check(false);req(read(p.projectFileId)===final&&read(journalId)===encode(record(pending)),"MIGRATION_MARKER_CHANGED");write(journalId,encode(record(complete)));return {status:complete,revision:p.baseRevision+(forward?1:2)};
 }finally{io.releaseLock()}
}
if(typeof module!=='undefined')module.exports={BuildFormatMigration,ExecuteFormatMigration};
