// Apps Script V8 prototype. No public web app, trigger or agent-callable endpoint.
// Install core.js as second .gs source; only trusted owner has script access.
function serviceConfig_(){
  const raw=PropertiesService.getScriptProperties().getProperty("MEMORY_SERVICE_CONFIG");
  if(!raw)throw Error("CONFIG_MISSING");
  const c=JSON.parse(raw);if(c.enabled!==true||c.isolationVerified!==true)throw Error("SERVICE_DISABLED");return ValidateMemoryServiceConfig(c);
}
function serviceStore_(c){
  const lock=LockService.getScriptLock();
  const allowed=new Map([[c.projectFileId,c.contextFolderId],[c.journalFileId,c.contextFolderId]]);
  Object.entries(c.targets).forEach(([path,id])=>allowed.set(id,path.startsWith("context/domain/")?c.domainFolderId:c.contextFolderId));
  function exact(id,parent){
    if(!parent)throw Error("PARENT_MISSING");
    const f=DriveApp.getFileById(id),ps=f.getParents();
    if(f.isTrashed()||!ps.hasNext()||ps.next().getId()!==parent||ps.hasNext()||!["text/plain","text/markdown","application/octet-stream"].includes(f.getMimeType()))throw Error("FILE_SCOPE_OR_TYPE");
    return f;
  }
  function resolve(id){if(!allowed.has(id))throw Error("FILE_NOT_ALLOWED");return exact(id,allowed.get(id));}
  return {
    tryLock(){return lock.tryLock(1000);},
    releaseLock(){lock.releaseLock();},
    read(id){return resolve(id).getBlob().getDataAsString("UTF-8");},
    write(id,value){resolve(id).setContent(value);},
    receiptSlot(bundleId){
      if(!/^[A-Za-z0-9_-]{1,128}$/.test(bundleId))throw Error("BAD_BUNDLE_ID");
      const fs=DriveApp.getFolderById(c.receiptFolderId).getFilesByName("receipt-"+bundleId+".md");
      if(!fs.hasNext())throw Error("PREPROVISION_RECEIPT_SLOT");
      const f=fs.next(),id=f.getId();if(fs.hasNext()||allowed.has(id))throw Error("AMBIGUOUS_RECEIPT_SLOT");
      exact(id,c.receiptFolderId);allowed.set(id,c.receiptFolderId);return id;
    },
    digest(value){return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,value,Utilities.Charset.UTF_8).map(b=>("0"+((b+256)%256).toString(16)).slice(-2)).join("");}
  };
}
function mergeApprovedPlan(){
  const c=serviceConfig_(),f=DriveApp.getFileById(c.approvedPlanFileId),ps=f.getParents();
  if(f.isTrashed()||!ps.hasNext()||ps.next().getId()!==c.approvalFolderId||ps.hasNext())throw Error("APPROVAL_SCOPE");
  return MemoryMergeService(serviceStore_(c),c,ValidateManualMemoryPlan(JSON.parse(f.getBlob().getDataAsString("UTF-8"))));
}
function recoverPendingMerge(){const c=serviceConfig_();return MemoryMergeService(serviceStore_(c),c,null);}

// Owner-only private input. The owner must verify the census and snapshot before preparing.
function privateJson_(id,parent){
  if(!id||!parent)throw Error("PRIVATE_INPUT_CONFIG");
  const f=DriveApp.getFileById(id),ps=f.getParents();
  if(f.isTrashed()||!ps.hasNext()||ps.next().getId()!==parent||ps.hasNext())throw Error("PRIVATE_INPUT_SCOPE");
  return JSON.parse(f.getBlob().getDataAsString("UTF-8"));
}
function prepareStructuredProposal(){
  const c=serviceConfig_(),s=serviceStore_(c);
  if(!s.tryLock())return {status:"BUSY"};
  try{return buildMergeProposal(refreshStructuredInput_(c,s),v=>s.digest(v));}finally{s.releaseLock();}
}
function mergeApprovedProposal(){
  const c=serviceConfig_(),s=serviceStore_(c);
  return ExecuteApprovedProposal(s,c,()=>privateJson_(c.approvedProposalFileId,c.approvalFolderId),()=>refreshStructuredInput_(c,s));
}

 // Read-only catalog adapter, single My Drive workspace; no shared-drive promise.
function catalogConfig_(c){
  if(!c.catalog||c.catalog.enabled!==true)throw Error("CATALOG_DISABLED");
  if(!c.catalog.folders||c.catalog.folders.receipt!==c.receiptFolderId)throw Error("CATALOG_RECEIPT_SCOPE");
  return {...c.catalog,projectId:c.projectId,projectFileId:c.projectFileId,journalFileId:c.journalFileId};
}
function catalogStore_(c,mainStore){
  const q=catalogConfig_(c);
  function parentOnly_(item,parent){
    const ps=item.getParents();if(item.isTrashed()||!ps.hasNext()||ps.next().getId()!==parent||ps.hasNext())throw Error("CATALOG_PARENT_SCOPE");
  }
  function file_(f,parent){
    parentOnly_(f,parent);
    if(!["text/plain","text/markdown","application/octet-stream"].includes(f.getMimeType()))throw Error("CATALOG_MIME");
    const limit=q.maxFileChars??200000;
    if(f.getSize()>limit*4)throw Error("CATALOG_FILE_SIZE");
    return {id:f.getId(),parentId:parent,name:f.getName(),text:f.getBlob().getDataAsString("UTF-8")};
  }
  return {
    digest:v=>mainStore.digest(v),
    readMain:id=>mainStore.read(id),
    assertFolder:(id,parent)=>parentOnly_(DriveApp.getFolderById(id),parent),
    readBundle:(id,parent)=>file_(DriveApp.getFileById(id),parent),
    listPage:(folderId,token)=>{
      const folder=DriveApp.getFolderById(folderId);parentOnly_(folder,q.workspaceId);
      // Only configured direct-child files are scanned. No hidden nested data.
      const sub=folder.getFolders();while(sub.hasNext()){const child=sub.next();if(!(q.templateFolderIds||[]).includes(child.getId()))throw Error("CATALOG_NESTED_FOLDER");}
      const it=token===null?folder.getFiles():DriveApp.continueFileIterator(token),files=[];
      const pageSize=q.pageSize??25;if(!Number.isSafeInteger(pageSize)||pageSize<1||pageSize>100)throw Error("CATALOG_PAGE_SIZE");
      while(it.hasNext()&&files.length<pageSize)files.push(file_(it.next(),folderId));
      const more=it.hasNext();return {files,complete:!more,next:more?it.getContinuationToken():null};
    }
  };
}
function scanMemoryCatalogOwner(){
  const c=serviceConfig_(),s=serviceStore_(c);
  if(!s.tryLock())return {status:"BUSY"};
  try{return scanMemoryCatalog(catalogStore_(c,s),catalogConfig_(c));}finally{s.releaseLock();}
}
function refreshStructuredInput_(c,s){
  const raw=privateJson_(c.plannerInputFileId,c.approvalFolderId);
  if(!c.catalog||c.catalog.enabled!==true)return raw;
  const scan=scanMemoryCatalog(catalogStore_(c,s),catalogConfig_(c));
  const id=raw.bundle&&raw.bundle.bundleId;
  if(!Object.prototype.hasOwnProperty.call(scan.selectedBundles,id))throw Error("LIVE_BUNDLE_NOT_READY");
  if(raw.snapshot.projectText!==scan.projectText)throw Error("LIVE_SNAPSHOT_STALE");
  return {...raw,catalog:scan.catalog,bundle:scan.selectedBundles[id]};
}

 // Optional owner-only synchronous batch. No trigger, automatic approval, or remote endpoint.
function batchConfig_(c){
  const b=c.batch;
  if(!b||b.enabled!==true||!c.catalog||c.catalog.enabled!==true)throw Error("BATCH_DISABLED");
  if(!b.registryFileId||!b.approvalFiles||typeof b.approvalFiles!=="object"||Array.isArray(b.approvalFiles))throw Error("BATCH_CONFIG");
  const ids=[b.registryFileId,...Object.values(b.approvalFiles)];
  if(ids.some(id=>typeof id!=="string"||!id||id===c.projectFileId||id===c.journalFileId||Object.values(c.targets).includes(id))||new Set(ids).size!==ids.length)throw Error("BATCH_PRIVATE_ID_SCOPE");
  return b;
}
function batchStateUnderLock_(c,s,b){
  const scan=scanMemoryCatalog(catalogStore_(c,s),catalogConfig_(c));
  const registry=privateJson_(b.registryFileId,c.approvalFolderId);
  if(registry.projectId!==c.projectId||registry.registryComplete!==true||!registry.files||!Array.isArray(registry.retiredIds))throw Error("BATCH_REGISTRY_UNVERIFIED");
  const files={};
  for(const [path,meta] of Object.entries(registry.files)){
    if(!meta||!Object.prototype.hasOwnProperty.call(c.targets,path)||c.targets[path]!==meta.id)throw Error("BATCH_REGISTRY_SCOPE");
    files[path]={id:meta.id,prefix:meta.prefix,columns:meta.columns,text:s.read(meta.id)};
  }
  if(s.read(c.projectFileId)!==scan.projectText)throw Error("BATCH_SNAPSHOT_STALE");
  return {scan,snapshot:{projectId:c.projectId,projectText:scan.projectText,revision:scan.catalog.revision,registryComplete:true,retiredIds:registry.retiredIds,files}};
}
function runOwnerBatch_(mode){
  const c=serviceConfig_(),b=batchConfig_(c),s=serviceStore_(c);
  const readApproval=k=>Object.prototype.hasOwnProperty.call(b.approvalFiles,k)?privateJson_(b.approvalFiles[k],c.approvalFolderId):null;
  const state=()=>batchStateUnderLock_(c,s,b);
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const io={
    now:()=>Date.now(),
    timestamp:()=>new Date().toISOString().replace(/\.\d{3}Z$/,"Z"),
    readState:()=>{if(!s.tryLock())return {status:"BUSY"};try{return state();}finally{s.releaseLock();}},
    build:i=>buildMergeProposal(i,v=>s.digest(v)),
    verifyApproval:a=>verifyApprovedProposal(a,v=>s.digest(v)),
    readApproval,
    execute:(k,expected)=>ExecuteApprovedProposal(serviceStore_(c),c,
      ()=>{const a=readApproval(k);if(!same(a,expected))throw Error("BATCH_APPROVAL_CHANGED");return a;},
      ()=>{const x=state();if(!Object.prototype.hasOwnProperty.call(x.scan.selectedBundles,k))throw Error("BATCH_BUNDLE_NOT_READY");return {snapshot:x.snapshot,catalog:x.scan.catalog,bundle:x.scan.selectedBundles[k]};})
  };
  return runMemoryBatch(io,{mode,projectId:c.projectId,maxAttempts:b.maxAttempts,maxMerges:b.maxMerges,maxMillis:b.maxMillis,priority:b.priority});
}
function previewMemoryBatchOwner(){return runOwnerBatch_("PLAN");}
function executeMemoryBatchOwner(){return runOwnerBatch_("EXECUTE");}

 // Owner-only advisory review. No external request or write.
function memoryReviewPacket_(c,s){
  if(!c.review||c.review.enabled!==true)throw Error("REVIEW_DISABLED");
  const q=c.review;
  const policy=privateJson_(q.policyFileId,c.approvalFolderId);
  const sources=privateJson_(q.sourcesFileId,c.approvalFolderId);
  const input=refreshStructuredInput_(c,s);
  const proposal=buildMergeProposal(input,v=>s.digest(v));
  return {packet:MemoryReviewRequest(input,proposal,policy,sources,v=>s.digest(v),buildMergeProposal),policy};
}
function prepareMemoryReviewOwner(){
  const c=serviceConfig_(),s=serviceStore_(c);
  if(!s.tryLock())return {status:"BUSY"};
  try{return memoryReviewPacket_(c,s).packet;}finally{s.releaseLock();}
}
function assessMemoryReviewOwner(){
  const c=serviceConfig_(),s=serviceStore_(c);
  if(!s.tryLock())return {status:"BUSY"};
  try{const x=memoryReviewPacket_(c,s),r=privateJson_(c.review.responseFileId,c.approvalFolderId);
    return EvaluateMemoryReview(x.packet,r,x.policy,v=>s.digest(v));
  }finally{s.releaseLock();}
}

 // Owner-only conditional gate. Read context inside the already held script lock.
function conditionalMemoryContext_(c,s){
  if(!c.autoMerge||c.autoMerge.enabled!==true||!c.catalog||c.catalog.enabled!==true||!c.review||c.review.enabled!==true)throw Error("AUTO_DISABLED");
  const a=c.autoMerge,q=c.review;
  return {input:refreshStructuredInput_(c,s),policy:privateJson_(a.policyFileId,c.approvalFolderId),attestation:privateJson_(a.attestationFileId,c.approvalFolderId),reviewPolicy:privateJson_(q.policyFileId,c.approvalFolderId),sources:privateJson_(q.sourcesFileId,c.approvalFolderId),response:privateJson_(q.responseFileId,c.approvalFolderId)};
}
function conditionalMemoryApi_(){return {build:buildMergeProposal,prepare:MemoryReviewRequest,evaluate:EvaluateMemoryReview,core:MemoryMergeService};}
function previewConditionalMemoryMergeOwner(){
  const c=serviceConfig_(),s=serviceStore_(c);if(!s.tryLock())return {status:"BUSY"};
  try{return ConditionalMemoryPlan(conditionalMemoryContext_(c,s),Date.now(),v=>s.digest(v),conditionalMemoryApi_());}finally{s.releaseLock();}
}
function executeConditionalMemoryMergeOwner(){
  const c=serviceConfig_(),s=serviceStore_(c);
  return ExecuteConditionalMemoryMerge(s,c,()=>conditionalMemoryContext_(c,s),()=>Date.now(),conditionalMemoryApi_());
}

 // Optional owner-only external reviewer; no network call while holding script lock.
function providerReviewContext_(c,s,withConsent){
  if(!c.reviewProvider||c.reviewProvider.enabled!==true||!c.catalog||c.catalog.enabled!==true)throw Error("PROVIDER_DISABLED");
  if(!s.tryLock())throw Error("PROVIDER_BUSY");
  try{
    const x=memoryReviewPacket_(c,s),q=c.reviewProvider;
    const provider=privateJson_(q.providerFileId,c.approvalFolderId);
    return {packet:x.packet,policy:x.policy,provider,consent:withConsent?privateJson_(q.consentFileId,c.approvalFolderId):null};
  }finally{s.releaseLock();}
}
function previewReviewProviderOwner(){
  const c=serviceConfig_(),s=serviceStore_(c),x=providerReviewContext_(c,s,false);
  const canonical=v=>JSON.stringify((function sort(o){return Array.isArray(o)?o.map(sort):o&&typeof o==="object"?Object.fromEntries(Object.keys(o).sort().map(k=>[k,sort(o[k])])):o;})(v));
  return {packet:x.packet,providerDigest:s.digest(canonical(x.provider))};
}
function runReviewProviderOwner(){
  const initial=serviceConfig_(),s=serviceStore_(initial);
  const read=()=>{const c=serviceConfig_();if(JSON.stringify(c)!==JSON.stringify(initial))throw Error("PROVIDER_CONFIG_CHANGED");return providerReviewContext_(c,s,true);};
  const secret=k=>PropertiesService.getScriptProperties().getProperty("MEMORY_REVIEW_"+k+"_KEY");
  const transport=r=>{
    const res=UrlFetchApp.fetch(r.url,{method:"post",headers:r.headers,contentType:"application/json",payload:r.body,muteHttpExceptions:true,followRedirects:false,validateHttpsCertificates:true});
    return {status:res.getResponseCode(),body:res.getContentText("UTF-8")};
  };
  return RunProviderReview(read,transport,secret,()=>Date.now(),v=>s.digest(v),EvaluateMemoryReview);
}

 // Owner-only bounded integration. All private job slots are pre-provisioned.
function runSmartMemoryBatchOwner(){
  const c=serviceConfig_(),q=c.smartBatch,b=batchConfig_(c),s=serviceStore_(c);
  if(!q||q.enabled!==true||!c.review?.enabled||!c.autoMerge?.enabled||!c.reviewProvider?.enabled||!q.jobs||Array.isArray(q.jobs))throw Error("SMART_BATCH_DISABLED");
  const privateIds=Object.values(q.jobs).flatMap(j=>[j.sourcesFileId,j.consentFileId,j.slotFileId,...(j.attestationFileId?[j.attestationFileId]:[])]);
  const reserved=[c.projectFileId,c.journalFileId,...Object.values(c.targets),b.registryFileId,c.review.policyFileId,c.autoMerge.policyFileId,c.reviewProvider.providerFileId];
  if(privateIds.some(id=>typeof id!=="string"||!id||reserved.includes(id))||new Set(privateIds).size!==privateIds.length)throw Error("SMART_PRIVATE_ID_SCOPE");
  const canonical=x=>JSON.stringify((function sort(v){return Array.isArray(v)?v.map(sort):v&&typeof v==="object"?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sort(v[k])])):v;})(x));
  const hash=x=>s.digest(canonical(x)),same=(a,b)=>canonical(a)===canonical(b);
  function configFresh(){if(!same(c,serviceConfig_()))throw Error("SMART_CONFIG_CHANGED");}
  function locked(fn){if(!s.tryLock())throw Error("SMART_BUSY");try{configFresh();return fn();}finally{s.releaseLock();}}
  function job(k){return Object.prototype.hasOwnProperty.call(q.jobs,k)?q.jobs[k]:null;}
  function privateSlot_(id){
    const f=DriveApp.getFileById(id),ps=f.getParents();
    if(f.isTrashed()||!ps.hasNext()||ps.next().getId()!==c.approvalFolderId||ps.hasNext()||!["text/plain","text/markdown","application/octet-stream"].includes(f.getMimeType()))throw Error("SMART_SLOT_SCOPE");
    return f;
  }
  function current(k){
    configFresh();
    const j=job(k),st=batchStateUnderLock_(c,s,b);
    if(!j||!Object.prototype.hasOwnProperty.call(st.scan.selectedBundles,k))throw Error("SMART_NOT_READY");
    const input={snapshot:st.snapshot,catalog:st.scan.catalog,bundle:st.scan.selectedBundles[k],timestamp:j.timestamp};
    const policy=privateJson_(c.review.policyFileId,c.approvalFolderId),sources=privateJson_(j.sourcesFileId,c.approvalFolderId);
    const proposal=buildMergeProposal(input,v=>s.digest(v));
    const packet=MemoryReviewRequest(input,proposal,policy,sources,v=>s.digest(v),buildMergeProposal);
    return {input,sources,providerContext:{packet,policy,provider:privateJson_(c.reviewProvider.providerFileId,c.approvalFolderId),consent:privateJson_(j.consentFileId,c.approvalFolderId)}};
  }
  function slot(k){return JSON.parse(privateSlot_(job(k).slotFileId).getBlob().getDataAsString("UTF-8"));}
  function cachedContext(k,result){
    const x=current(k),v=slot(k),pc=x.providerContext;
    const key={projectId:pc.packet.request.projectId,bundleId:k,requestDigest:pc.packet.requestDigest,providerDigest:hash(pc.provider),consentDigest:hash(pc.consent)};
    if(v.state!=="COMPLETE"||v.format!=="review-slot-v1"||!same(v.key,key)||v.resultDigest!==hash(v.result)||!same(v.result,result))throw Error("SMART_CACHE_CHANGED");
    if(!job(k).attestationFileId)throw Error("SMART_ATTESTATION_REQUIRED");
    const policy=privateJson_(c.autoMerge.policyFileId,c.approvalFolderId),attestation=privateJson_(job(k).attestationFileId,c.approvalFolderId);
    ValidateCachedReviewAge(v,policy,attestation,Date.now());
    return {input:x.input,policy,reviewPolicy:pc.policy,sources:x.sources,response:v.result.response,attestation};
  }
  const api=conditionalMemoryApi_(),clock=()=>Date.now();
  const io={
    now:clock,
    readState:()=>locked(()=>batchStateUnderLock_(c,s,b)),
    review:(k,reserve)=>{
      if(!job(k))return {status:"REVIEW_REQUIRED"};
      const ioSlot={digest:v=>s.digest(v),now:clock,tryLock:()=>s.tryLock(),releaseLock:()=>s.releaseLock(),readSlot:()=>slot(k),writeSlot:v=>privateSlot_(job(k).slotFileId).setContent(JSON.stringify(v)+"\n"),
        send:r=>{
          const res=UrlFetchApp.fetch(r.url,{method:"post",headers:r.headers,contentType:"application/json",payload:r.body,muteHttpExceptions:true,followRedirects:false,validateHttpsCertificates:true});
          return {status:res.getResponseCode(),body:res.getContentText("UTF-8")};
        }};
      // Only reserve budget on EMPTY; cache reads consume no calls. A conservative
      // budget reservation can be consumed even when provider consent later fails.
      const status=locked(()=>slot(k).state);
      const allowed=status==="EMPTY"?reserve():false;
      return ReviewSlotJob(ioSlot,()=>current(k).providerContext,(ctx,send)=>ReviewProviderCall(ctx,send,kind=>PropertiesService.getScriptProperties().getProperty("MEMORY_REVIEW_"+kind+"_KEY"),clock(),v=>s.digest(v),EvaluateMemoryReview),EvaluateMemoryReview,allowed);
    },
    eligible:(k,result)=>locked(()=>{const plan=ConditionalMemoryPlan(cachedContext(k,result),clock(),v=>s.digest(v),api).plan;return {planDigest:hash(plan),resultRevision:plan.baseRevision+Number(plan.targets.length>0)};}),
    execute:(k,result,expected)=>ExecuteConditionalMemoryMerge(serviceStore_(c),c,()=>{
      const ctx=cachedContext(k,result),plan=ConditionalMemoryPlan(ctx,clock(),v=>s.digest(v),api).plan;
      if(hash(plan)!==expected.planDigest)throw Error("SMART_PLAN_CHANGED");return ctx;
    },clock,api)
  };
  return RunReviewMergeBatch(io,{projectId:c.projectId,maxAttempts:q.maxAttempts,maxMerges:q.maxMerges,maxCalls:q.maxCalls,maxMillis:q.maxMillis,priority:q.priority});
}

// Pure configuration and audit guards; no Drive calls.
function ValidateMemoryServiceConfig(c){
 const need=(v,e)=>{if(!v)throw Error(e);},id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,128}$/.test(x)&&x!=="REPLACE",obj=x=>x&&typeof x==="object"&&!Array.isArray(x);
 need(obj(c)&&c.enabled===true&&c.isolationVerified===true&&id(c.projectId)&&obj(c.targets),"SERVICE_CONFIG");
 const roles=new Map();
 function add(value,role){need(id(value),"CONFIG_ID_"+role);need(!roles.has(value),"CONFIG_ROLE_ALIAS");roles.set(value,role);}
 function optional(value,role){if(value!==undefined&&value!==null&&value!==""&&value!=="REPLACE")add(value,role);}
 for(const k of ["projectFileId","journalFileId","contextFolderId","receiptFolderId","approvalFolderId"])add(c[k],k);
 optional(c.domainFolderId,"domainFolderId");
 for(const [path,value] of Object.entries(c.targets)){
  need(/^context\/(?:domain\/)?[a-z0-9][a-z0-9_-]*\.md$/.test(path)&&!["context/project.md","context/sync-journal.md"].includes(path),"CONFIG_TARGET_PATH");
  if(path.startsWith("context/domain/"))need(id(c.domainFolderId),"CONFIG_DOMAIN");
  add(value,"target");
 }
 for(const k of ["approvedPlanFileId","plannerInputFileId","approvedProposalFileId"])optional(c[k],k);
 if(c.catalog?.enabled===true){
  need(obj(c.catalog.folders)&&c.catalog.folders.receipt===c.receiptFolderId,"CONFIG_RECEIPT_ROOT");
  add(c.catalog.workspaceId,"workspace");
  for(const k of ["mr","conflict","branches"])add(c.catalog.folders[k],k);
 }
 if(c.batch?.enabled===true){
  need(c.catalog?.enabled===true&&obj(c.batch.approvalFiles),"CONFIG_BATCH");
  add(c.batch.registryFileId,"registry");
  for(const value of Object.values(c.batch.approvalFiles))add(value,"batchApproval");
 }
 if(c.review?.enabled===true){
  for(const k of ["policyFileId","sourcesFileId","responseFileId"])add(c.review[k],"review_"+k);
 }
 if(c.autoMerge?.enabled===true){
  need(c.catalog?.enabled===true&&c.review?.enabled===true,"CONFIG_AUTO_DEP");
  for(const k of ["policyFileId","attestationFileId"])add(c.autoMerge[k],"auto_"+k);
 }
 if(c.reviewProvider?.enabled===true){
  need(c.catalog?.enabled===true&&c.review?.enabled===true,"CONFIG_PROVIDER_DEP");
  for(const k of ["providerFileId","consentFileId"])add(c.reviewProvider[k],"provider_"+k);
 }
 if(c.smartBatch?.enabled===true){
  need(c.batch?.enabled===true&&c.autoMerge?.enabled===true&&c.reviewProvider?.enabled===true&&obj(c.smartBatch.jobs),"CONFIG_SMART_DEP");
  for(const [k,j] of Object.entries(c.smartBatch.jobs)){
   need(id(k)&&obj(j),"CONFIG_SMART_JOB");
   for(const field of ["sourcesFileId","consentFileId","slotFileId"])add(j[field],"smart_"+field);
   if(j.attestationFileId!==undefined)add(j.attestationFileId,"smart_attestation");
  }
 }
 return c;
}
function ValidateCachedReviewAge(slot,policy,attestation,now){
 const need=(v,e)=>{if(!v)throw Error(e);};
 need(slot?.state==="COMPLETE"&&Number.isSafeInteger(slot.reservedAt)&&Number.isSafeInteger(slot.completedAt)&&Number.isSafeInteger(now)&&slot.reservedAt>=0&&slot.reservedAt<=slot.completedAt&&slot.completedAt<=now,"SMART_CACHE_TIME");
 need(Number.isSafeInteger(policy?.maxReviewAgeSeconds)&&policy.maxReviewAgeSeconds>=1&&policy.maxReviewAgeSeconds<=86400&&now-slot.completedAt<=policy.maxReviewAgeSeconds*1000,"SMART_CACHE_EXPIRED");
 const reviewed=Date.parse(attestation?.reviewedAt);
 need(Number.isFinite(reviewed)&&reviewed>=slot.completedAt&&reviewed<=now,"SMART_ATTESTATION_TIME");
}
function ValidateManualMemoryPlan(plan){
 if(!plan||typeof plan!=="object"||Array.isArray(plan)||Object.prototype.hasOwnProperty.call(plan,"authorization"))throw Error("MANUAL_PLAN_AUTHORIZATION");
 return plan;
}

function preflightMemoryDeploymentOwner(){
 const raw=PropertiesService.getScriptProperties().getProperty("MEMORY_SERVICE_CONFIG");if(!raw)throw Error("CONFIG_MISSING");
 const c=JSON.parse(raw),s=serviceStore_(c);if(!s.tryLock())return {status:"BUSY",productionReady:false,changed:false};
 try{
  const folderParent=(id,parent)=>{const f=DriveApp.getFolderById(id),ps=f.getParents();if(f.isTrashed()||!ps.hasNext()||ps.next().getId()!==parent||ps.hasNext())throw Error("PREFLIGHT_FOLDER_SCOPE");};
  return MemoryDeploymentPreflight(c,{verifyFolders:cfg=>{if(cfg.catalog?.enabled){const w=cfg.catalog.workspaceId;folderParent(cfg.contextFolderId,w);for(const id of Object.values(cfg.catalog.folders))folderParent(id,w);}if(cfg.domainFolderId&&cfg.domainFolderId!=="REPLACE")folderParent(cfg.domainFolderId,cfg.contextFolderId);},readMain:id=>s.read(id),readRegistry:id=>privateJson_(id,c.approvalFolderId),scan:()=>scanMemoryCatalog(catalogStore_(c,s),catalogConfig_(c))},ValidateMemoryServiceConfig,x=>InspectMemoryTables(x,ParseMemoryRegistry));
 }finally{s.releaseLock();}
}
