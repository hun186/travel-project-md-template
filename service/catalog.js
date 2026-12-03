// Read-only scoped catalog scanner. Adapter supplies storage, scope and digest.
function scanMemoryCatalog(io,cfg){
 "use strict";
 const need=(v,e)=>{if(!v)throw Error(e);};
 const obj=v=>v&&typeof v==="object"&&!Array.isArray(v), id=v=>typeof v==="string"&&/^[A-Za-z0-9_-]{1,128}$/.test(v);
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 const canon=x=>JSON.stringify((function sort(v){return Array.isArray(v)?v.map(sort):obj(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sort(v[k])])):v;})(x));
 const hash=x=>io.digest(canon(x)), equal=(a,b)=>canon(a)===canon(b);
 const hex=x=>typeof x==="string"&&/^[0-9a-f]{64}$/.test(x);
 const ordered=a=>a.sort((x,y)=>x.id<y.id?-1:x.id>y.id?1:0);
 const H={mr:"# Service memory MR v1\n",bundle:"# Service sealed bundle v1\n",receipt:"# Service merge receipt v1\n",conflict:"# Service conflict v1\n",journal:"# Service merge journal v1\n"};
 const reserved="# Reserved service receipt — not merged\n";
 const limit=cfg.maxFiles??300,pages=cfg.maxPages??30, size=cfg.maxFileChars??200000,totalLimit=cfg.maxTotalChars??4000000;
 need([limit,pages,size,totalLimit].every(n=>Number.isSafeInteger(n)&&n>0)&&limit<=10000&&pages<=1000&&size<=1000000&&totalLimit<=20000000,"SCAN_LIMIT");
 need(id(cfg.projectId)&&id(cfg.workspaceId)&&id(cfg.projectFileId)&&id(cfg.journalFileId)&&obj(cfg.folders)&&["mr","receipt","conflict","branches"].every(k=>id(cfg.folders[k]))&&new Set(Object.values(cfg.folders)).size===4&&obj(cfg.ignore??{}),"SCAN_CONFIG");
 const ignored=cfg.ignore??{};
 for(const [k,v] of Object.entries(ignored))need(id(k)&&hex(v),"IGNORE_CONFIG");
 function unpack(text,header){need(typeof text==="string"&&text.startsWith(header),"UNSUPPORTED_FORMAT");let x;try{x=JSON.parse(text.slice(header.length));}catch{throw Error("BAD_JSON");}need(obj(x),"BAD_OBJECT");return x;}
 function field(text,k){const a=text.split("\n").filter(l=>l.startsWith("- "+k+": "));need(a.length===1,"PROJECT_FIELD");return a[0].slice(k.length+4);}
 function markers(){
  const project=io.readMain(cfg.projectFileId), journal=io.readMain(cfg.journalFileId);
  need(field(project,"project_id")===cfg.projectId&&field(project,"status")==="INITIALIZED"&&field(project,"memory_protocol")==="branch-v1"&&field(project,"merge_mode")==="ENFORCED_SERVICE"&&field(project,"sync_state")==="CLEAN","PROJECT_NOT_CLEAN");
  const rev=field(project,"revision");need(/^(0|[1-9]\d*)$/.test(rev)&&Number.isSafeInteger(Number(rev)),"REVISION");
  const j=unpack(journal,H.journal);need(j.state==="IDLE"||j.state==="COMPLETED","JOURNAL_PENDING");
  return {project,journal,revision:Number(rev),lastBatchId:field(project,"last_batch_id"),j};
 }
 function scanOnce(){
  const mark=markers(), allIds=new Set(), observed=[], mrs=[], receipts=[], conflicts=[], bundles=new Map();let chars=0,count=0;
  function record(file,parent){
   need(obj(file)&&id(file.id)&&file.parentId===parent&&typeof file.name==="string"&&typeof file.text==="string"&&file.text.length<=size&&!allIds.has(file.id),"FILE_SCOPE_OR_DUPLICATE");
   allIds.add(file.id);count++;chars+=file.text.length;need(count<=limit&&chars<=totalLimit,"SCAN_BUDGET");
   observed.push({id:file.id,parentId:file.parentId,name:file.name,digest:io.digest(file.text)});
  }
  for(const kind of ["mr","receipt","conflict"]){
   const root=cfg.folders[kind];io.assertFolder(root,cfg.workspaceId);
   let token=null,seen=new Set(),terminal=false;
   for(let n=0;n<pages;n++){
    const page=io.listPage(root,token);need(obj(page)&&Array.isArray(page.files)&&typeof page.complete==="boolean","PAGE_INVALID");
    for(const file of page.files){
     record(file,root);
     if(own(ignored,file.id)){need(ignored[file.id]===io.digest(file.text),"IGNORED_FILE_CHANGED");continue;}
     if(kind==="mr"){
      const m=unpack(file.text,H.mr);
      need(m.projectId===cfg.projectId&&m.workspaceId===cfg.workspaceId&&id(m.mrId)&&id(m.bundleId)&&id(m.branchFolderId)&&id(m.bundleFileId)&&hex(m.sealedDigest),"MR_SCOPE");
      need(file.name==="mr-"+m.mrId+".md","MR_NAME");
      mrs.push({...m,fileId:file.id});
      if(!bundles.has(m.bundleFileId)){
       io.assertFolder(m.branchFolderId,cfg.folders.branches);
       const bf=io.readBundle(m.bundleFileId,m.branchFolderId);record(bf,m.branchFolderId);
       const b=unpack(bf.text,H.bundle);
       bundles.set(m.bundleFileId,{file:bf,b,digest:hash(b)});
      }
      const {file:bf,b,digest}=bundles.get(m.bundleFileId);
      need(bf.parentId===m.branchFolderId&&bf.name==="bundle-"+m.bundleId+".md"&&b.projectId===cfg.projectId&&b.bundleId===m.bundleId&&b.mrId===m.mrId&&id(b.branchId)&&digest===m.sealedDigest&&Array.isArray(b.dependencies)&&b.dependencies.every(id)&&new Set(b.dependencies).size===b.dependencies.length&&!b.dependencies.includes(b.bundleId)&&Array.isArray(b.operations)&&b.operations.length>0&&Number.isSafeInteger(b.baseRevision)&&b.baseRevision>=0&&b.baseRevision<=mark.revision&&(!own(b,"supersedes")||id(b.supersedes)&&b.supersedes!==b.bundleId),"BUNDLE_INVALID");
     }else if(kind==="receipt"){
      if(file.text===reserved){need(/^receipt-[A-Za-z0-9_-]{1,128}\.md$/.test(file.name),"RESERVED_SLOT_NAME");continue;}
      const r=unpack(file.text,H.receipt);
      need(r.projectId===cfg.projectId&&id(r.bundleId)&&id(r.mrId)&&r.batchId===r.bundleId&&file.name==="receipt-"+r.bundleId+".md"&&Number.isSafeInteger(r.baseRevision)&&r.baseRevision>=0&&Number.isSafeInteger(r.resultRevision)&&r.resultRevision<=mark.revision&&["MERGED","NO_OP"].includes(r.outcome)&&r.resultRevision===r.baseRevision+Number(r.outcome==="MERGED")&&hex(r.planDigest)&&Array.isArray(r.targets)&&r.targets.length<=20&&((r.outcome==="MERGED")=== (r.targets.length>0))&&obj(r.mapping),"RECEIPT_INVALID");
      const targetIds=new Set(),targetPaths=new Set();for(const t of r.targets){need(obj(t)&&id(t.id)&&typeof t.path==="string"&&/^context\/(?:domain\/)?[a-z0-9][a-z0-9_-]*\.md$/.test(t.path)&&!["context/project.md","context/sync-journal.md"].includes(t.path)&&!targetIds.has(t.id)&&!targetPaths.has(t.path),"RECEIPT_TARGET");targetIds.add(t.id);targetPaths.add(t.path);}
      for(const [k,v] of Object.entries(r.mapping))need(/^TMP-[A-Za-z0-9_-]+$/.test(k)&&typeof v==="string"&&/^[A-Z][A-Z0-9_-]*-\d+$/.test(v),"RECEIPT_MAPPING");
      receipts.push({fileId:file.id,bundleId:r.bundleId,mrId:r.mrId,projectId:r.projectId,verified:true,resultRevision:r.resultRevision,mapping:r.mapping,planDigest:r.planDigest});
     }else{
      const c=unpack(file.text,H.conflict);need(c.projectId===cfg.projectId&&id(c.bundleId)&&id(c.conflictId)&&file.name==="conflict-"+c.conflictId+".md","CONFLICT_INVALID");conflicts.push({fileId:file.id,bundleId:c.bundleId,conflictId:c.conflictId});
     }
    }
    if(page.complete){need(page.next===null,"PAGE_TERMINAL");terminal=true;break;}
    need(typeof page.next==="string"&&page.next.length>0&&!seen.has(page.next),"PAGE_CURSOR");seen.add(page.next);token=page.next;
   }
   need(terminal,"SCAN_PARTIAL");
  }
  io.assertFolder(cfg.folders.branches,cfg.workspaceId);
  need(equal(mark,markers()),"MARKERS_CHANGED");
  const by=new Map(), mrIds=new Map(), rBy=new Map(), blocked=new Set(), successors=new Map(), receiptSlots=new Set();
  // Reject duplicate receipt names even when one is an empty reserved slot.
  for(const x of observed.filter(x=>x.parentId===cfg.folders.receipt&&!own(ignored,x.id))){need(!receiptSlots.has(x.name),"RECEIPT_AMBIGUOUS");receiptSlots.add(x.name);}
  for(const r of receipts){need(!rBy.has(r.bundleId),"RECEIPT_AMBIGUOUS");rBy.set(r.bundleId,r);}
  if(mark.j.state==="COMPLETED"){const r=rBy.get(mark.j.bundleId);need(r&&r.fileId===mark.j.slot&&r.planDigest===mark.j.digest&&r.resultRevision===mark.revision&&mark.j.resultRevision===mark.revision&&mark.lastBatchId===r.bundleId,"JOURNAL_RECEIPT_MISMATCH");}
  for(const m of mrs){
   if(mrIds.has(m.mrId)){blocked.add(m.bundleId);blocked.add(mrIds.get(m.mrId));}mrIds.set(m.mrId,m.bundleId);
   if(!by.has(m.bundleId))by.set(m.bundleId,[]);by.get(m.bundleId).push(m);
   const b=bundles.get(m.bundleFileId).b;
   if(b.supersedes){if(!successors.has(b.supersedes))successors.set(b.supersedes,new Set());successors.get(b.supersedes).add(b.bundleId);}
  }
  for(const [k,a] of by)if(a.length!==1)blocked.add(k);
  for(const [k,a] of successors)if(a.size>1){blocked.add(k);for(const b of a)blocked.add(b);}
  // Any cycle in supersession links is ambiguous; also block descendants of ambiguous replacements.
  for(const [k,a] of by){let x=k,visited=new Set();while(by.has(x)){if(visited.has(x)){for(const v of visited)blocked.add(v);break;}visited.add(x);const b=bundles.get(by.get(x)[0].bundleFileId).b;if(!b.supersedes)break;x=b.supersedes;}}
  let change=true;while(change){change=false;for(const [k,a] of successors)if(blocked.has(k))for(const v of a)if(!blocked.has(v)){blocked.add(v);change=true;}}
  const entries=[];
  for(const [k,a] of by){
   const m=a[0],b=bundles.get(m.bundleFileId).b;let state="READY";
   const r=rBy.get(k);
   if(r){need(r.mrId===m.mrId,"RECEIPT_MR_MISMATCH");state="MERGED";}
   else if(blocked.has(k)||conflicts.some(c=>c.bundleId===k))state="CONFLICT";
   else if(b.supersedes&&rBy.has(b.supersedes))state="REBASE_REQUIRED";
   else if(successors.has(k))state="SUPERSEDED";
   else if(b.supersedes&&!by.has(b.supersedes))state="DEPENDENCY";
   else if(b.dependencies.some(d=>!rBy.has(d)||blocked.has(d)))state="DEPENDENCY";
   entries.push({bundleId:k,mrId:m.mrId,state,sealedDigest:m.sealedDigest,sourceFileId:m.fileId,bundleFileId:m.bundleFileId});
  }
  entries.sort((a,b)=>a.bundleId<b.bundleId?-1:a.bundleId>b.bundleId?1:0);
  receipts.sort((a,b)=>a.bundleId<b.bundleId?-1:a.bundleId>b.bundleId?1:0);
  const catalog={projectId:cfg.projectId,revision:mark.revision,lastBatchId:mark.lastBatchId,complete:true,stable:true,journalClean:true,entries,receipts,censusDigest:hash({files:ordered(observed),project:mark.project,journal:mark.journal})};
  return {catalog,projectText:mark.project,selectedBundles:Object.fromEntries(entries.filter(e=>e.state==="READY").map(e=>[e.bundleId,bundles.get(e.bundleFileId).b]))};
 }
 const a=scanOnce(),b=scanOnce();need(equal(a,b),"CENSUS_UNSTABLE");return b;
}
if(typeof module!=='undefined')module.exports={scanMemoryCatalog};
