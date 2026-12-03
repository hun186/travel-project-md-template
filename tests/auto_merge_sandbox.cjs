const {createHash}=require('node:crypto');
const {ConditionalMemoryPlan,ExecuteConditionalMemoryMerge}=require('../service/auto_merge.js');
const {buildMergeProposal}=require('../service/planner.js');
const {MemoryReviewRequest,EvaluateMemoryReview}=require('../service/review.js');
const {MemoryMergeService}=require('../service/core.js');
function runAutoTests(gate,execute,api,digest){
 const ok=(v,m="assertion")=>{if(!v)throw Error(m);},copy=x=>JSON.parse(JSON.stringify(x));
 const canon=x=>JSON.stringify((function sort(v){return Array.isArray(v)?v.map(sort):v&&typeof v==="object"?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sort(v[k])])):v;})(x)),hash=x=>digest(canon(x));
 const time=Date.parse("2026-12-03T01:00:00Z"),ts="2026-12-03T01:00:00Z",project="- project_id: P\n- status: INITIALIZED\n- memory_protocol: branch-v1\n- merge_mode: ENFORCED_SERVICE\n- revision: 15\n- sync_state: CLEAN\n- last_batch_id: old\n- last_updated: 2026-12-01T00:00:00Z\n";
 const cfg={enabled:true,autoMerge:{enabled:true},catalog:{enabled:true},review:{enabled:true},projectId:"P",projectFileId:"P",journalFileId:"J",targets:{"context/evidence.md":"E"}};
 const blank="# Reserved service receipt — not merged\n",idle="# Service merge journal v1\n{\"state\":\"IDLE\"}\n";
 function fresh(){
  const file={id:"E",prefix:"EVD",columns:["ID","Claim"],text:"# Evidence\n| ID | Claim |\n|---|---|\n| EVD-001 | old |\n"};
  const b={projectId:"P",bundleId:"B",branchId:"A",mrId:"MR_B",baseRevision:15,dependencies:[],operations:[{kind:"add",path:"context/evidence.md",id:"TMP-A-B-1",values:["new public evidence"]}]};
  const input={snapshot:{projectId:"P",projectText:project,revision:15,registryComplete:true,retiredIds:["EVD-002"],files:{"context/evidence.md":file}},catalog:{projectId:"P",revision:15,lastBatchId:"old",complete:true,stable:true,journalClean:true,entries:[{bundleId:"B",mrId:"MR_B",state:"READY",sealedDigest:hash(b)}],receipts:[]},bundle:b,timestamp:ts};
  const policy={format:"memory-auto-policy-v1",enabled:true,ownerPreauthorized:true,policyId:"POL",projectId:"P",reviewerId:"R",scope:"PUBLIC_EVIDENCE_APPEND_ONLY",validFrom:"2026-12-03T00:00:00Z",expiresAt:"2026-12-04T00:00:00Z",minRevision:15,maxRevision:20,maxOperations:3,maxSourceAgeSeconds:86400,maxReviewAgeSeconds:3600};
  const reviewPolicy={enabled:true,policyId:"RP",reviewerId:"R",externalExportAuthorized:false,exportPaths:[]};
  const sources=[{sourceId:"S1",locator:"https://example.com/source",excerpt:"source observation",observedAt:"2026-12-03T00:30:00Z",status:"CHECKED",exportCleared:false,operationIds:["TMP-A-B-1"]}];
  const x={input,policy,reviewPolicy,sources};
  attest(x);
  const files={P:project,J:idle,E:file.text,R:blank};
  const store={locked:false,writes:0,failAfter:0,tryLock(){if(this.locked)return false;this.locked=true;return true;},releaseLock(){this.locked=false;},read:k=>{ok(Object.hasOwn(files,k));return files[k];},write(k,v){ok(this.locked&&Object.hasOwn(files,k));files[k]=v;this.writes++;if(this.failAfter===this.writes)throw Error("WRITE_LOST");},receiptSlot:()=> "R",digest};
  return {x,files,store};
 }
 function attest(x){
  x.input.catalog.entries[0].sealedDigest=hash(x.input.bundle);
  const p=api.build(x.input,digest),q=api.prepare(x.input,p,x.reviewPolicy,x.sources,digest,api.build);
  x.response={format:"memory-semantic-response-v1",requestDigest:q.requestDigest,proposalDigest:q.request.proposalDigest,reviewerId:x.reviewPolicy.reviewerId,verdict:"PASS",items:q.request.operations.map(o=>({operationId:o.operationId,verdict:"SUPPORTED",sourceIds:o.sourceIds,reason:"supports observation"}))};
  x.attestation={format:"memory-review-attestation-v1",projectId:"P",bundleId:"B",policyDigest:hash(x.policy),requestDigest:q.requestDigest,responseDigest:hash(x.response),sourceDigest:hash(x.sources),reviewerId:"R",submitterId:"A",provenanceVerified:true,publicEvidenceOnly:true,noProtectedChange:true,noKnownContradiction:true,reviewedAt:"2026-12-03T00:45:00Z"};
 }
 const tests=[];function t(name,f){try{f();tests.push({name,status:"PASS"});}catch(e){tests.push({name,status:"FAIL",error:e.message});}}
 function deny(f,code){let e;try{f();}catch(x){e=x;}ok(e&&(!code||e.message===code),"expected "+code+" got "+e?.message);}
 const run=x=>gate(x,time,digest,api);
 const commit=(a,read=()=>copy(a.x),clock=()=>time,c=cfg)=>execute(a.store,c,read,clock,api);
 t("Eligible exact append returns policy-bound plan, not a write",()=>{const a=fresh(),r=run(a.x);ok(r.status==="POLICY_ELIGIBLE"&&r.plan.mapping["TMP-A-B-1"]==="EVD-003"&&r.authorization.policyDigest===hash(a.x.policy)&&a.store.writes===0);});
 t("Disabled or missing owner preauthorization refused",()=>{for(const k of ["enabled","ownerPreauthorized"]){const a=fresh();a.x.policy[k]=false;deny(()=>run(a.x),"AUTO_POLICY");}});
 t("Expired and future policy refused",()=>{const a=fresh();deny(()=>gate(a.x,Date.parse(a.x.policy.expiresAt),digest,api),"AUTO_POLICY_TIME");deny(()=>gate(a.x,Date.parse(a.x.policy.validFrom)-1,digest,api),"AUTO_POLICY_TIME");});
 t("Revision ceiling and wrong project refused",()=>{const a=fresh();a.x.policy.maxRevision=15;deny(()=>run(a.x),"AUTO_PROJECT_REVISION");const b=fresh();b.x.policy.projectId="X";deny(()=>run(b.x),"AUTO_PROJECT_REVISION");});
 t("Invalid policy bounds refused",()=>{const a=fresh();a.x.policy.maxOperations=11;deny(()=>run(a.x),"AUTO_POLICY_BOUNDS");});
 t("Existing evidence update never auto eligible",()=>{const a=fresh();a.x.input.bundle.operations[0].kind="update";deny(()=>run(a.x),"AUTO_SCOPE");});
 t("Protected and unknown paths never auto eligible",()=>{for(const p of ["context/bookings.md","context/decisions.md","context/budget.md","context/findings.md","context/domain/custom.md"]){const a=fresh();a.x.input.bundle.operations[0].path=p;deny(()=>run(a.x),"AUTO_SCOPE");}});
 t("Replacement never auto eligible",()=>{const a=fresh();a.x.input.bundle.supersedes="Z";deny(()=>run(a.x),"AUTO_SCOPE");});
 t("Stale, future or unchecked source refused",()=>{for(const v of ["2026-12-01T00:00:00Z","2026-12-04T00:00:00Z"]){const a=fresh();a.x.sources[0].observedAt=v;deny(()=>run(a.x),"AUTO_SOURCE_FRESHNESS");}const b=fresh();b.x.sources[0].status="UNVERIFIED";deny(()=>run(b.x),"AUTO_SOURCE_FRESHNESS");});
 t("Reviewer concerns and contradiction never authorize",()=>{const a=fresh();a.x.response.verdict="CONCERNS";deny(()=>run(a.x),"AUTO_REVIEW_NOT_PASS");const b=fresh();b.x.response.items[0].verdict="CONTRADICTED";deny(()=>run(b.x),"AUTO_REVIEW_NOT_PASS");});
 t("Self review refused",()=>{const a=fresh();a.x.attestation.submitterId="R";deny(()=>run(a.x),"AUTO_ATTESTATION");});
 t("Missing provenance or privacy clearance refused",()=>{for(const k of ["provenanceVerified","publicEvidenceOnly","noProtectedChange","noKnownContradiction"]){const a=fresh();a.x.attestation[k]=false;deny(()=>run(a.x),"AUTO_ATTESTATION");}});
 t("Policy or attestation source binding changed",()=>{const a=fresh();a.x.policy.maxOperations=2;deny(()=>run(a.x),"AUTO_ATTESTATION");const b=fresh();b.x.attestation.sourceDigest="x";deny(()=>run(b.x),"AUTO_ATTESTATION");});
 t("Expired or future review refused",()=>{const a=fresh();a.x.policy.maxReviewAgeSeconds=10;attest(a.x);deny(()=>run(a.x),"AUTO_REVIEW_TIME");const b=fresh();b.x.attestation.reviewedAt="2026-12-04T00:00:00Z";deny(()=>run(b.x),"AUTO_REVIEW_TIME");});
 t("Real core executes one authorized append with audit receipt",()=>{const a=fresh(),r=commit(a);ok(r.status==="MERGED"&&r.receipt.authorization.kind==="CONDITIONAL_EVIDENCE_V1"&&a.files.E.includes("EVD-003 | new public evidence")&&a.files.P.includes("revision: 16")&&!a.store.locked);});
 t("Disabled feature and busy lock never write",()=>{const a=fresh();deny(()=>commit(a,undefined,undefined,{...cfg,autoMerge:{enabled:false}}),"AUTO_DISABLED");a.store.locked=true;ok(commit(a).status==="BUSY"&&a.store.writes===0);});
 t("Pending journal blocks new auto transaction",()=>{const a=fresh();a.files.J="# Service merge journal v1\n{\"state\":\"PENDING\"}\n";ok(commit(a).status==="RECOVERY_REQUIRED"&&a.store.writes===0);});
 t("Policy revoked inside lock before journal stops writes",()=>{const a=fresh();let n=0;deny(()=>commit(a,()=>{const x=copy(a.x);if(++n===2)x.policy.enabled=false;return x;}),"AUTO_POLICY");ok(a.store.writes===0&&!a.store.locked);});
 t("Policy expiration between checks stops writes",()=>{const a=fresh();let n=0;deny(()=>commit(a,undefined,()=>++n===1?time:Date.parse(a.x.policy.expiresAt)),"AUTO_POLICY_TIME");ok(a.store.writes===0);});
 t("Live target change rejected before writes",()=>{const a=fresh();a.files.E+="external\n";deny(()=>commit(a),"TARGET_CHANGED");ok(a.store.writes===0);});
 t("Changed fresh authorization stops before journal",()=>{const a=fresh();let n=0;deny(()=>commit(a,()=>{const x=copy(a.x);if(++n===2){x.policy.policyId="NEW";attest(x);}return x;}),"AUTO_AUTHORIZATION_CHANGED");ok(a.store.writes===0);});
 t("Lost write response preserves authorized durable recovery",()=>{const a=fresh();a.store.failAfter=3;deny(()=>commit(a),"WRITE_LOST");ok(a.files.J.includes("PENDING")&&!a.store.locked);a.store.failAfter=0;a.x.policy.enabled=false;const r=api.core(a.store,cfg,null);ok(r.status==="MERGED"&&r.receipt.authorization.kind==="CONDITIONAL_EVIDENCE_V1"&&a.files.P.includes("revision: 16"));});
 t("Planner manipulation of old bytes rejected by independent append check",()=>{const a=fresh();const fake={...api,build:(i,d)=>{const p=api.build(i,d);p.plan.targets[0].after=p.plan.targets[0].after.replace("| EVD-001 | old |","| EVD-001 | changed |");return p;},prepare:(i,p,pol,s,d,b)=>api.prepare(i,p,pol,s,d,b)};const x=a.x,p=fake.build(x.input,digest),q=fake.prepare(x.input,p,x.reviewPolicy,x.sources,digest,fake.build);x.response.requestDigest=q.requestDigest;x.response.proposalDigest=q.request.proposalDigest;x.attestation.requestDigest=q.requestDigest;x.attestation.responseDigest=hash(x.response);deny(()=>gate(x,time,digest,fake),"AUTO_APPEND_ONLY");});
 return {passed:tests.filter(x=>x.status==="PASS").length,failed:tests.filter(x=>x.status==="FAIL").length,tests};
}
const r=runAutoTests(ConditionalMemoryPlan,ExecuteConditionalMemoryMerge,{build:buildMergeProposal,prepare:MemoryReviewRequest,evaluate:EvaluateMemoryReview,core:MemoryMergeService},v=>createHash('sha256').update(v,'utf8').digest('hex'));console.log(JSON.stringify(r,null,2));if(r.failed)process.exitCode=1;
