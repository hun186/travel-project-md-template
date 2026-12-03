const {createHash}=require('node:crypto');
const {runMemoryBatch}=require('../service/batch.js');
const {buildMergeProposal,verifyApprovedProposal}=require('../service/planner.js');
const {MemoryMergeService}=require('../service/core.js');
const {ExecuteApprovedProposal}=require('../service/orchestrator.js');
function runBatchTests(batch,build,verify,core,execute,digest){
 const ok=(x,m="assertion")=>{if(!x)throw Error(m);},copy=x=>JSON.parse(JSON.stringify(x)),canon=x=>JSON.stringify((function sort(v){return Array.isArray(v)?v.map(sort):v&&typeof v==="object"?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sort(v[k])])):v;})(x)),hash=x=>digest(canon(x));
 const P="P",timestamp="2026-12-03T00:00:00Z",project="- project_id: P\n- status: INITIALIZED\n- memory_protocol: branch-v1\n- merge_mode: ENFORCED_SERVICE\n- revision: 15\n- sync_state: CLEAN\n- last_batch_id: old\n- last_updated: 2026-12-01T00:00:00Z\n";
 const cfg={enabled:true,projectId:P,projectFileId:"project",journalFileId:"journal",targets:{"context/findings.md":"F"}};
 const header="# Service merge receipt v1\n",slot="# Reserved service receipt — not merged\n";
 function fresh(ids=["A","B","C"]){
  const f={project,journal:"# Service merge journal v1\n{\"state\":\"IDLE\"}\n",F:"# Findings\n| ID | Claim |\n|---|---|\n| FND-001 | original |\n"},bundles={},approvals={};
  const s={locked:false,writes:0,failAfter:0,tryLock(){if(this.locked)return false;this.locked=true;return true;},releaseLock(){this.locked=false;},read(k){ok(Object.hasOwn(f,k),"unknown");return f[k];},write(k,v){ok(this.locked&&Object.hasOwn(f,k),"write scope");this.writes++;f[k]=v;if(this.failAfter===this.writes)throw Error("LOST_RESPONSE");},receiptSlot:k=>"receipt_"+k,digest};
  for(const k of ids){bundles[k]={projectId:P,bundleId:k,branchId:"X",mrId:"MR_"+k,baseRevision:15,dependencies:[],operations:[{kind:"add",path:"context/findings.md",id:"TMP-X-"+k+"-1",values:["claim "+k]}]};f["receipt_"+k]=slot;}
  let scans=0,execs=0,time=0;
  function state(){
   scans++;
   const revision=Number(f.project.match(/- revision: (\d+)/)[1]),lastBatchId=f.project.match(/- last_batch_id: (.+)/)[1],jr=JSON.parse(f.journal.split("\n").slice(1).join("\n"));
   if(jr.state==="PENDING")throw Error("PENDING");
   const receipts=ids.filter(k=>f["receipt_"+k]!==slot).map(k=>({...JSON.parse(f["receipt_"+k].slice(header.length)),verified:true}));
   const entries=ids.map(k=>({bundleId:k,mrId:bundles[k].mrId,sealedDigest:hash(bundles[k]),state:receipts.some(r=>r.bundleId===k)?"MERGED":bundles[k].dependencies.every(d=>receipts.some(r=>r.bundleId===d))?"READY":"DEPENDENCY"}));
   const catalog={projectId:P,revision,lastBatchId,complete:true,stable:true,journalClean:true,entries,receipts,censusDigest:hash({entries,receipts,project:f.project})};
   return {scan:{catalog,projectText:f.project,selectedBundles:Object.fromEntries(entries.filter(e=>e.state==="READY").map(e=>[e.bundleId,copy(bundles[e.bundleId])]))},snapshot:{projectId:P,projectText:f.project,revision,registryComplete:true,retiredIds:["FND-002"],files:{"context/findings.md":{id:"F",prefix:"FND",columns:["ID","Claim"],text:f.F}}}};
  }
  function input(k,st=state()){return {snapshot:st.snapshot,catalog:st.scan.catalog,bundle:st.scan.selectedBundles[k],timestamp};}
  function approve(k){const p=build(input(k),digest);return {format:"owner-approved-plan-v1",decision:"APPROVED",proposal:p,approvedProposalDigest:hash(p)};}
  const io={now:()=>time,timestamp:()=>timestamp,readState:state,build:i=>build(i,digest),verifyApproval:a=>verify(a,digest),readApproval:k=>approvals[k]??null,execute(k,expected){execs++;return execute(s,cfg,()=>{const a=io.readApproval(k);if(canon(a)!==canon(expected))throw Error("APPROVAL_CHANGED");return a;},()=>input(k));}};
  return {f,s,bundles,approvals,io,state,input,approve,get scans(){return scans},get execs(){return execs},set time(v){time=v}};
 }
 const opts={mode:"EXECUTE",projectId:P,maxAttempts:10,maxMerges:3,maxMillis:90000}, run=(x,o={})=>batch(x.io,{...opts,...o}),tests=[];
 function t(name,fn){try{fn();tests.push({name,status:"PASS"});}catch(e){tests.push({name,status:"FAIL",error:e.message});}}
 t("Read-only plan mode generates ordered proposals without approval or writes",()=>{const x=fresh(["C","A","B"]);x.io.readApproval=()=>{throw Error("not needed")};const r=run(x,{mode:"PLAN",priority:["B"]});ok(r.items.map(i=>i.bundleId).join(",")==="B,A,C"&&r.items.every(i=>i.status==="REVIEW_REQUIRED")&&x.s.writes===0&&x.execs===0);});
 t("No approvals means no writes",()=>{const x=fresh(),r=run(x);ok(r.items.length===3&&r.items.every(i=>i.status==="REVIEW_REQUIRED")&&x.s.writes===0);});
 t("Approved item executes actual planner, orchestrator and core",()=>{const x=fresh();x.approvals.A=x.approve("A");const r=run(x);ok(r.merged===1&&r.items[0].status==="MERGED"&&x.f.F.includes("FND-003 | claim A")&&x.f.project.includes("revision: 16"));});
 t("Approval for old catalog becomes stale after previous merge",()=>{const x=fresh();x.approvals.A=x.approve("A");x.approvals.B=x.approve("B");const r=run(x);ok(r.merged===1&&r.items.find(i=>i.bundleId==="B").status==="STALE_APPROVAL"&&!x.f.F.includes("claim B"));});
 t("Fresh approval callback can execute multiple independent bundles",()=>{const x=fresh();x.io.readApproval=k=>x.approvals[k]??(x.approvals[k]=x.approve(k));const r=run(x);ok(r.merged===3&&x.f.project.includes("revision: 18")&&x.f.F.includes("FND-005 | claim C"));});
 t("Dependency becomes ready only after verified prior receipt",()=>{const x=fresh(["A","B"]);x.bundles.B.dependencies=["A"];x.io.readApproval=k=>x.approvals[k]??(x.approvals[k]=x.approve(k));const r=run(x,{priority:["B"]});ok(r.items.map(i=>i.bundleId).join(",")==="A,B"&&r.merged===2);});
 t("Dependency without receipt not selected even at highest priority",()=>{const x=fresh();x.bundles.B.dependencies=["X"];const r=run(x,{mode:"PLAN",priority:["B"]});ok(!r.items.some(i=>i.bundleId==="B"));});
 t("Attempt cap bounds proposals",()=>{const x=fresh(),r=run(x,{mode:"PLAN",maxAttempts:1});ok(r.status==="ATTEMPT_LIMIT"&&r.items.length===1);});
 t("Merge cap stops even with more fresh approvals",()=>{const x=fresh();x.io.readApproval=k=>x.approvals[k]??(x.approvals[k]=x.approve(k));const r=run(x,{maxMerges:1});ok(r.status==="MERGE_LIMIT"&&r.merged===1&&x.execs===1);});
 t("Time budget checked before scanning",()=>{const x=fresh();let n=0;x.io.now=()=>n++===0?0:100;const r=run(x,{maxMillis:10});ok(r.status==="TIME_BUDGET"&&x.scans===0);});
 t("Time budget checked again before execution",()=>{const x=fresh();x.approvals.A=x.approve("A");let n=0;x.io.now=()=>n++<2?0:100;const r=run(x,{maxMillis:10});ok(r.status==="TIME_BUDGET"&&x.execs===0&&x.s.writes===0);});
 t("Incomplete catalog refuses entire batch",()=>{const x=fresh();x.io.readState=()=>{const s=x.state();s.scan.catalog.complete=false;return s};ok(run(x).status==="UNVERIFIED_STATE"&&x.s.writes===0);});
 t("Duplicate catalog entries stop before selection",()=>{const x=fresh();x.io.readState=()=>{const s=x.state();s.scan.catalog.entries.push(s.scan.catalog.entries[0]);return s};ok(run(x).status==="AMBIGUOUS_CATALOG");});
 t("Wrong selected bundle identity fails closed",()=>{const x=fresh();x.io.readState=()=>{const s=x.state();s.scan.selectedBundles.A=s.scan.selectedBundles.B;return s};ok(run(x).status==="BUNDLE_IDENTITY");});
 t("Approval for another bundle rejected",()=>{const x=fresh();x.approvals.A=x.approve("B");ok(run(x).status==="APPROVAL_IDENTITY"&&x.s.writes===0);});
 t("Invalid approval stops without writing",()=>{const x=fresh();x.approvals.A=x.approve("A");x.approvals.A.decision="DENIED";ok(run(x).status==="APPROVAL_READ_OR_VERIFY_FAILED"&&x.s.writes===0);});
 t("Approval revoked before execution stops batch",()=>{const x=fresh();x.approvals.A=x.approve("A");const orig=x.io.execute;x.io.execute=(k,a)=>{delete x.approvals[k];return orig(k,a);};const r=run(x);ok(r.status==="STOP_AND_CHECK_JOURNAL"&&x.s.writes===0&&x.execs===1);});
 t("Lost write response stops entire batch and durable plan recovers",()=>{const x=fresh();x.approvals.A=x.approve("A");x.s.failAfter=3;const r=run(x);ok(r.status==="STOP_AND_CHECK_JOURNAL"&&r.merged===0&&x.execs===1&&x.f.journal.includes("PENDING"));x.s.failAfter=0;ok(core(x.s,cfg,null).status==="MERGED"&&x.f.project.includes("revision: 16"));});
 t("Pending journal on initial scan stops batch",()=>{const x=fresh();x.f.journal="# Service merge journal v1\n{\"state\":\"PENDING\"}\n";ok(run(x).status==="SCAN_OR_SNAPSHOT_FAILED"&&x.execs===0);});
 t("Busy execution stops batch without claiming merge",()=>{const x=fresh();x.approvals.A=x.approve("A");x.io.execute=()=>({status:"BUSY"});const r=run(x);ok(r.status==="BUSY"&&r.merged===0&&x.s.writes===0);});
 t("Recovery required stops batch",()=>{const x=fresh();x.approvals.A=x.approve("A");x.io.execute=()=>({status:"RECOVERY_REQUIRED"});ok(run(x).status==="RECOVERY_REQUIRED"&&x.s.writes===0);});
 t("Malformed service response not treated as success",()=>{const x=fresh();x.approvals.A=x.approve("A");x.io.execute=()=>({status:"MERGED",receipt:{bundleId:"B"}});const r=run(x);ok(r.status==="STOP_AND_CHECK_JOURNAL"&&r.merged===0);});
 t("Receipt disappears after first merge: no next execution",()=>{const x=fresh();x.approvals.A=x.approve("A");x.io.readState=()=>{const s=x.state();if(s.snapshot.revision===16)s.scan.catalog.receipts=[];return s};const r=run(x);ok(r.status==="RECEIPT_RECHECK_FAILED"&&r.merged===1&&x.execs===1);});
 t("Invalid bounded options rejected",()=>{const x=fresh();let caught=false;try{run(x,{maxMerges:100});}catch(e){caught=e.message==="BATCH_OPTIONS";}ok(caught&&x.s.writes===0);});
 return {passed:tests.filter(t=>t.status==="PASS").length,failed:tests.filter(t=>t.status==="FAIL").length,tests};
}
const r=runBatchTests(runMemoryBatch,buildMergeProposal,verifyApprovedProposal,MemoryMergeService,ExecuteApprovedProposal,v=>createHash('sha256').update(v,'utf8').digest('hex'));console.log(JSON.stringify(r,null,2));if(r.failed)process.exitCode=1;
