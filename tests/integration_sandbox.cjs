const {createHash}=require('node:crypto');
const {buildMergeProposal}=require('../service/planner.js');
const {MemoryMergeService}=require('../service/core.js');
const {ExecuteApprovedProposal}=require('../service/orchestrator.js');
function runE2E(build,execute,core,digest){
 const copy=x=>JSON.parse(JSON.stringify(x)),canon=x=>JSON.stringify((function sort(v){return Array.isArray(v)?v.map(sort):v&&typeof v==="object"?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sort(v[k])])):v;})(x)),hash=x=>digest(canon(x)),ok=(v,m="assertion")=>{if(!v)throw Error(m)};
 const project="- project_id: P\n- status: INITIALIZED\n- memory_protocol: branch-v1\n- merge_mode: ENFORCED_SERVICE\n- revision: 15\n- sync_state: CLEAN\n- last_batch_id: old\n- last_updated: 2026-12-01T00:00:00Z\n";
 const blank="# Reserved service receipt — not merged\n",idle="# Service merge journal v1\n{\"state\":\"IDLE\"}\n";
 const cfg={enabled:true,projectId:"P",projectFileId:"project",journalFileId:"journal",targets:{"context/findings.md":"F","context/evidence.md":"E","context/risks.md":"R"}};
 function fresh(){
  const tables={"context/findings.md":{id:"F",prefix:"FND",columns:["ID","Claim","Evidence"],text:"# Findings\n| ID | Claim | Evidence |\n|---|---|---|\n| FND-001 | old | EVD-001 |\n"},"context/evidence.md":{id:"E",prefix:"EVD",columns:["ID","Source"],text:"# Evidence\n| ID | Source |\n|---|---|\n| EVD-001 | original |\n"},"context/risks.md":{id:"R",prefix:"RSK",columns:["ID","Risk"],text:"# Risks\n| ID | Risk |\n|---|---|\n| RSK-001 | original risk |\n"}};
  const b={bundleId:"B",branchId:"A",mrId:"MR_B",projectId:"P",baseRevision:14,dependencies:[],operations:[{kind:"add",path:"context/evidence.md",id:"TMP-A-B-1",values:["new source"]},{kind:"add",path:"context/findings.md",id:"TMP-A-B-2",values:["new claim","TMP-A-B-1"]}]};
  const input={snapshot:{projectId:"P",projectText:project,revision:15,registryComplete:true,retiredIds:["FND-002"],files:tables},catalog:{projectId:"P",revision:15,lastBatchId:"old",complete:true,stable:true,journalClean:true,entries:[{bundleId:"B",mrId:"MR_B",state:"READY",sealedDigest:hash(b)}],receipts:[]},bundle:b,timestamp:"2026-12-03T00:00:00Z"};
  const proposal=build(input,digest);const envelope={format:"owner-approved-plan-v1",decision:"APPROVED",proposal,approvedProposalDigest:hash(proposal)};
  const files={project,journal:idle,F:tables["context/findings.md"].text,E:tables["context/evidence.md"].text,R:tables["context/risks.md"].text,receipt_B:blank};
  const s={files,locked:false,writes:0,reads:0,failAfter:0,failRead:0,afterWrite:null,tryLock(){if(this.locked)return false;this.locked=true;return true;},releaseLock(){this.locked=false;},read(k){ok(Object.hasOwn(files,k),"missing "+k);this.reads++;if(this.failRead===this.reads)throw Error("READ_LOST");return files[k];},write(k,v){ok(this.locked&&Object.hasOwn(files,k),"unlocked or unknown write");this.writes++;files[k]=v;if(this.afterWrite)this.afterWrite(k);if(this.failAfter===this.writes)throw Error("WRITE_LOST");},receiptSlot(b){return "receipt_"+b;},digest};
  return {input,envelope,s,approvalReads:0,freshReads:0};
 }
 function run(x,approval=()=>copy(x.envelope),live=()=>copy(x.input)){return execute(x.s,cfg,()=>{x.approvalReads++;return approval();},()=>{ok(x.s.locked,"fresh gate must run under lock");x.freshReads++;return live();});}
 function done(x){ok(x.s.files.project.includes("- revision: 16\n")&&x.s.files.project.includes("- sync_state: CLEAN")&&x.s.files.F.includes("| FND-003 | new claim | EVD-002 |")&&x.s.files.E.includes("| EVD-002 | new source |")&&x.s.files.receipt_B.includes('"resultRevision":16')&&x.s.files.journal.includes('"state":"COMPLETED"')&&!x.s.locked);}
 function reject(fn,code){let e;try{fn();}catch(err){e=err;}ok(e&&(!code||e.message===code),"expected "+code+" got "+e?.message);}
 const tests=[];let faults=0;function t(name,fn){try{fn();tests.push({name,status:"PASS"});}catch(e){tests.push({name,status:"FAIL",error:e.message});}}
 t("Real planner -> approval -> locked core -> receipt",()=>{const x=fresh(),r=run(x);ok(r.status==="MERGED"&&x.freshReads===1&&x.approvalReads===2);done(x);});
 t("Approval revoked before lock preflight rejects without writes",()=>{const x=fresh();reject(()=>run(x,()=>{const a=copy(x.envelope);if(x.approvalReads===2)a.decision="REJECTED";return a;}),"APPROVAL_REQUIRED");ok(x.s.writes===0&&!x.s.locked);});
 t("Changed approved envelope rejected even with recomputed digest",()=>{const x=fresh();reject(()=>run(x,()=>{const a=copy(x.envelope);if(x.approvalReads===2){a.proposal.catalogDigest="changed";a.approvedProposalDigest=hash(a.proposal);}return a;}),"APPROVAL_CHANGED");ok(x.s.writes===0);});
 t("Tampered plan denied before any writes",()=>{const x=fresh();x.envelope.proposal.plan.targets[0].after+="bad";reject(()=>run(x),"APPROVAL_DIGEST");ok(x.s.writes===0);});
 t("MR content changed after approval",()=>{const x=fresh();x.input.bundle.operations[0].values=["modified"];x.input.catalog.entries[0].sealedDigest=hash(x.input.bundle);reject(()=>run(x),"PROPOSAL_STALE");ok(x.s.writes===0);});
 t("MR state no longer READY",()=>{const x=fresh();x.input.catalog.entries[0].state="CONFLICT";reject(()=>run(x),"BUNDLE_NOT_READY");ok(x.s.writes===0);});
 t("Partial refreshed catalog fails closed",()=>{const x=fresh();x.input.catalog.complete=false;reject(()=>run(x),"CATALOG_UNVERIFIED");ok(x.s.writes===0);});
 t("New catalog entry invalidates approved proposal",()=>{const x=fresh();x.input.catalog.entries.push({bundleId:"C",mrId:"MR_C",state:"READY",sealedDigest:"new"});reject(()=>run(x),"PROPOSAL_STALE");ok(x.s.writes===0);});
 t("Stale project before lock gate",()=>{const x=fresh();x.s.files.project=x.s.files.project.replace("revision: 15","revision: 16");reject(()=>run(x),"STALE_PROJECT");ok(x.s.writes===0&&x.freshReads===0);});
 t("Target changed before execution",()=>{const x=fresh();x.s.files.E+="external\n";reject(()=>run(x),"TARGET_CHANGED");ok(x.s.writes===0);});
 t("Untouched ID registry file changed before execution",()=>{const x=fresh();x.s.files.R+="| RSK-002 | new |\n";reject(()=>run(x),"REGISTRY_CONTENT_CHANGED");ok(x.s.writes===0);});
 t("Changed retired ID registry rejected",()=>{const x=fresh();x.input.snapshot.retiredIds.push("FND-003");reject(()=>run(x),"PROPOSAL_STALE");ok(x.s.writes===0);});
 t("Busy lock skips fresh gate, no writes",()=>{const x=fresh();x.s.locked=true;ok(run(x).status==="BUSY"&&x.freshReads===0&&x.s.writes===0);});
 t("Completed replay works without reapplying fresh proposal",()=>{const x=fresh();run(x);const n=x.s.writes;ok(run(x,undefined,()=>{throw Error("should not replan");}).status==="ALREADY_MERGED"&&x.s.writes===n);done(x);});
 t("Every lost write response recovers same approved transaction",()=>{const probe=fresh();run(probe);for(let n=1;n<=probe.s.writes;n++){const x=fresh();x.s.failAfter=n;reject(()=>run(x),"WRITE_LOST");x.s.failAfter=0;ok(["MERGED","ALREADY_MERGED"].includes(run(x).status));done(x);faults++;}});
 t("Every read response loss retries safely",()=>{const probe=fresh();run(probe);for(let n=1;n<=probe.s.reads;n++){const x=fresh();x.s.failRead=n;reject(()=>run(x),"READ_LOST");x.s.failRead=0;ok(["MERGED","ALREADY_MERGED"].includes(run(x).status));done(x);faults++;}});
 t("Explicit recovery does not require fresh catalog for durable plan",()=>{const x=fresh();x.s.failAfter=3;reject(()=>run(x),"WRITE_LOST");x.s.failAfter=0;x.input.catalog.complete=false;ok(core(x.s,cfg,null).status==="MERGED");done(x);});
 t("Failure reading refreshed catalog never creates journal",()=>{const x=fresh();reject(()=>run(x,undefined,()=>{throw Error("CATALOG_READ_FAILED");}),"CATALOG_READ_FAILED");ok(x.s.files.journal===idle&&x.s.writes===0&&!x.s.locked);});
 t("Competing merge invocation while writes active stays BUSY",()=>{const x=fresh();let n=0;x.s.afterWrite=()=>{ok(run(x).status==="BUSY");n++;};ok(run(x).status==="MERGED"&&n===7);done(x);});
 t("No-op structured update produces receipt without revision change",()=>{const x=fresh();x.input.bundle.operations=[{kind:"update",path:"context/findings.md",id:"FND-001",base:["old","EVD-001"],values:["old","EVD-001"]}];x.input.catalog.entries[0].sealedDigest=hash(x.input.bundle);x.envelope.proposal=build(x.input,digest);x.envelope.approvedProposalDigest=hash(x.envelope.proposal);const r=run(x);ok(r.receipt.outcome==="NO_OP"&&r.receipt.resultRevision===15&&x.s.files.project.includes("- revision: 15\n"));});
 return {passed:tests.filter(x=>x.status==="PASS").length,failed:tests.filter(x=>x.status==="FAIL").length,faults,tests};
}
const r=runE2E(buildMergeProposal,ExecuteApprovedProposal,MemoryMergeService,v=>createHash('sha256').update(v,'utf8').digest('hex'));console.log(JSON.stringify(r,null,2));if(r.failed)process.exitCode=1;
