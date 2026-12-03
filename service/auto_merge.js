// Conditional policy gate; trusted owner inputs only, no model API or automatic deployment.
function ConditionalMemoryPlan(context,now,digest,api){
 "use strict";
 const need=(v,e)=>{if(!v)throw Error(e);};
 const obj=x=>x&&typeof x==="object"&&!Array.isArray(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
 const canon=x=>JSON.stringify((function sort(v){return Array.isArray(v)?v.map(sort):obj(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sort(v[k])])):v;})(x));
 const hash=x=>digest(canon(x)),date=x=>typeof x==="string"&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(x)?Date.parse(x):NaN;
 need(obj(context)&&Number.isFinite(now)&&typeof digest==="function"&&obj(api),"AUTO_INPUT");
 const {input,policy,reviewPolicy,sources,response,attestation}=context;
 need(obj(policy)&&policy.format==="memory-auto-policy-v1"&&policy.enabled===true&&policy.ownerPreauthorized===true&&id(policy.policyId)&&id(policy.projectId)&&id(policy.reviewerId)&&policy.scope==="PUBLIC_EVIDENCE_APPEND_ONLY","AUTO_POLICY");
 const from=date(policy.validFrom),until=date(policy.expiresAt);
 need(Number.isFinite(from)&&Number.isFinite(until)&&until>from&&until-from<=30*86400000&&now>=from&&now<until,"AUTO_POLICY_TIME");
 need([policy.minRevision,policy.maxRevision,policy.maxOperations,policy.maxSourceAgeSeconds,policy.maxReviewAgeSeconds].every(Number.isSafeInteger)&&policy.minRevision>=0&&policy.maxRevision>=policy.minRevision&&policy.maxRevision-policy.minRevision<=100&&policy.maxOperations>=1&&policy.maxOperations<=10&&policy.maxSourceAgeSeconds>=1&&policy.maxSourceAgeSeconds<=30*86400&&policy.maxReviewAgeSeconds>=1&&policy.maxReviewAgeSeconds<=86400,"AUTO_POLICY_BOUNDS");
 need(obj(input)&&obj(input.snapshot)&&obj(input.bundle)&&input.snapshot.projectId===policy.projectId&&input.bundle.projectId===policy.projectId&&input.snapshot.revision>=policy.minRevision&&input.snapshot.revision<policy.maxRevision,"AUTO_PROJECT_REVISION");
 need(Array.isArray(input.bundle.operations)&&input.bundle.operations.length>=1&&input.bundle.operations.length<=policy.maxOperations&&input.bundle.operations.every(o=>o.path==="context/evidence.md"&&o.kind==="add")&&!Object.prototype.hasOwnProperty.call(input.bundle,"supersedes"),"AUTO_SCOPE");
 need(obj(reviewPolicy)&&reviewPolicy.enabled===true&&reviewPolicy.reviewerId===policy.reviewerId&&Array.isArray(sources)&&sources.length>0&&sources.every(s=>s.status==="CHECKED"&&Number.isFinite(date(s.observedAt))&&date(s.observedAt)<=now&&now-date(s.observedAt)<=policy.maxSourceAgeSeconds*1000),"AUTO_SOURCE_FRESHNESS");
 const proposal=api.build(input,digest);
 const packet=api.prepare(input,proposal,reviewPolicy,sources,digest,api.build);
 const assessment=api.evaluate(packet,response,reviewPolicy,digest);
 need(packet.request.risk==="LOW"&&assessment.status==="REVIEW_PASS"&&assessment.writeAuthorized===false&&assessment.requiresOwnerApproval===true,"AUTO_REVIEW_NOT_PASS");
 // These assertions originate ONLY in owner-controlled files; model output cannot supply them.
 need(obj(attestation)&&attestation.format==="memory-review-attestation-v1"&&attestation.projectId===policy.projectId&&attestation.bundleId===input.bundle.bundleId&&attestation.policyDigest===hash(policy)&&attestation.requestDigest===packet.requestDigest&&attestation.responseDigest===hash(response)&&attestation.sourceDigest===hash(sources)&&attestation.reviewerId===policy.reviewerId&&id(attestation.submitterId)&&attestation.submitterId!==attestation.reviewerId&&attestation.provenanceVerified===true&&attestation.publicEvidenceOnly===true&&attestation.noProtectedChange===true&&attestation.noKnownContradiction===true,"AUTO_ATTESTATION");
 const reviewed=date(attestation.reviewedAt);
 need(Number.isFinite(reviewed)&&reviewed>=from&&reviewed<=now&&now-reviewed<=policy.maxReviewAgeSeconds*1000&&sources.every(s=>date(s.observedAt)<=reviewed),"AUTO_REVIEW_TIME");
 const p=proposal.plan;
 need(p.targets.length===1&&p.targets[0].path==="context/evidence.md"&&Object.keys(p.mapping).length===input.bundle.operations.length,"AUTO_TARGET");
 // Independently ensure existing text is untouched; only the exact newly assigned rows are inserted.
 const before=p.targets[0].before.split("\n"),after=p.targets[0].after.split("\n"),newIds=new Set(Object.values(p.mapping)),added=new Set();
 const retained=after.filter(line=>{const m=/^\|\s*([A-Z][A-Z0-9_-]*-\d+)\s*\|/.exec(line);if(!m||!newIds.has(m[1]))return true;need(!added.has(m[1]),"AUTO_DUPLICATE_ROW");added.add(m[1]);return false;});
 need(added.size===newIds.size&&newIds.size===input.bundle.operations.length&&canon(retained)===canon(before),"AUTO_APPEND_ONLY");
 const authorization={kind:"CONDITIONAL_EVIDENCE_V1",policyId:policy.policyId,policyDigest:hash(policy),requestDigest:packet.requestDigest,responseDigest:hash(response),attestationDigest:hash(attestation)};
 return {status:"POLICY_ELIGIBLE",plan:{...p,authorization},authorization,requiresTrustedOwnerInputs:true};
}
function ExecuteConditionalMemoryMerge(store,cfg,readContext,now,api){
 "use strict";
 const need=(v,e)=>{if(!v)throw Error(e);};
 const canon=x=>JSON.stringify((function sort(v){return Array.isArray(v)?v.map(sort):v&&typeof v==="object"?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sort(v[k])])):v;})(x));
 need(cfg.enabled===true&&cfg.autoMerge?.enabled===true&&cfg.catalog?.enabled===true&&cfg.review?.enabled===true&&typeof readContext==="function"&&typeof now==="function","AUTO_DISABLED");
 if(!store.tryLock())return {status:"BUSY"};
 try{
  const raw=store.read(cfg.journalFileId),header="# Service merge journal v1\n";
  need(raw.startsWith(header),"AUTO_JOURNAL_FORMAT");
  const j=JSON.parse(raw.slice(header.length));
  if(j.state==="PENDING")return {status:"RECOVERY_REQUIRED"};
  need(j.state==="IDLE"||j.state==="COMPLETED","AUTO_JOURNAL_STATE");
  const digest=v=>store.digest(v),context=readContext(),first=ConditionalMemoryPlan(context,now(),digest,api);
  // Borrow the already held lock for this one core invocation. No nested acquisition.
  const borrowed={tryLock:()=>true,releaseLock:()=>{},read:k=>store.read(k),write:(k,v)=>store.write(k,v),receiptSlot:k=>store.receiptSlot(k),digest};
  return api.core(borrowed,cfg,first.plan,locked=>{
   const fresh=readContext(),second=ConditionalMemoryPlan(fresh,now(),digest,api);
   need(canon(second.plan)===canon(locked),"AUTO_AUTHORIZATION_CHANGED");
   need(store.read(cfg.projectFileId)===fresh.input.snapshot.projectText,"AUTO_PROJECT_CHANGED");
   for(const [path,f] of Object.entries(fresh.input.snapshot.files)){
    need(Object.prototype.hasOwnProperty.call(cfg.targets,path)&&cfg.targets[path]===f.id&&store.read(f.id)===f.text,"AUTO_REGISTRY_CHANGED");
   }
  });
 }finally{store.releaseLock();}
}
if(typeof module!=='undefined')module.exports={ConditionalMemoryPlan,ExecuteConditionalMemoryMerge};
