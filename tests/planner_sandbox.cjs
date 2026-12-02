const {buildMergeProposal,verifyApprovedProposal}=require('../service/planner.js');
function runPlannerTests(build,verify){
 const digest=x=>x; // mock equality digest; deployed adapter uses SHA-256
 const canon=x=>JSON.stringify((function sort(v){return Array.isArray(v)?v.map(sort):v&&typeof v==="object"?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sort(v[k])])):v;})(x));
 const clone=x=>JSON.parse(JSON.stringify(x)),ok=(v,m="assertion")=>{if(!v)throw Error(m)};
 const text="- project_id: P\n- status: INITIALIZED\n- memory_protocol: branch-v1\n- merge_mode: ENFORCED_SERVICE\n- revision: 15\n- sync_state: CLEAN\n- last_batch_id: old\n- last_updated: 2026-12-01T00:00:00Z\n";
 function fresh(){
 const s={projectId:"P",projectText:text,revision:15,registryComplete:true,retiredIds:["FND-002"],files:{"context/findings.md":{id:"F",prefix:"FND",columns:["ID","Claim","Evidence"],text:"# Findings\n| ID | Claim | Evidence |\n|---|---|---|\n| FND-001 | A | EVD-001 |\n"},"context/evidence.md":{id:"E",prefix:"EVD",columns:["ID","Source"],text:"# Evidence\n| ID | Source |\n|---|---|\n| EVD-001 | S |\n"}}};
 const b={bundleId:"B",branchId:"A",mrId:"MR_B",projectId:"P",baseRevision:14,dependencies:[],operations:[{kind:"add",path:"context/evidence.md",id:"TMP-A-B-1",values:["New source"]},{kind:"add",path:"context/findings.md",id:"TMP-A-B-2",values:["New claim","TMP-A-B-1"]}]};
 return {snapshot:s,bundle:b,catalog:{complete:true,stable:true,projectId:"P",revision:15,lastBatchId:"old",journalClean:true,entries:[],receipts:[]},timestamp:"2026-12-03T00:00:00Z"};
 }
 function seal(x){x.catalog.entries=[{bundleId:x.bundle.bundleId,mrId:x.bundle.mrId,state:"READY",sealedDigest:digest(canon(x.bundle))}];return x;}
 const run=x=>build(seal(x),digest);
 function approve(p){return {format:"owner-approved-plan-v1",decision:"APPROVED",proposal:p,approvedProposalDigest:digest(canon(p))};}
 const tests=[];function t(name,f){try{f();tests.push({name,status:"PASS"});}catch(e){tests.push({name,status:"FAIL",error:e.message});}}
 function denied(f,code){let hit=false;try{f();}catch(e){hit=!code||e.message===code;}ok(hit,"expected "+code);}
 t("Plan construction is deterministic and read-only",()=>{const x=seal(fresh()),before=clone(x),a=build(x,digest),b=build(x,digest);ok(canon(a)===canon(b)&&canon(x)===canon(before)&&a.state==="REVIEW_REQUIRED");});
 t("Formal IDs skip active and retired IDs; cross-file TMP resolved",()=>{const p=run(fresh()).plan;ok(p.mapping["TMP-A-B-1"]==="EVD-002"&&p.mapping["TMP-A-B-2"]==="FND-003"&&p.targets.find(t=>t.id==="F").after.includes("| FND-003 | New claim | EVD-002 |"));});
 t("Old branch rebases on current snapshot",()=>{const p=run(fresh()).plan;ok(p.baseRevision===15);});
 t("Partial, unstable or stale catalog rejected",()=>{for(const k of ["complete","stable","journalClean"]){const x=fresh();x.catalog[k]=false;denied(()=>run(x),"CATALOG_UNVERIFIED");}const x=fresh();x.catalog.lastBatchId="other";denied(()=>run(x),"CATALOG_UNVERIFIED");});
 t("Missing complete ID registry rejected",()=>{const x=fresh();x.snapshot.registryComplete=false;denied(()=>run(x),"ID_REGISTRY_INCOMPLETE");});
 t("Wrong project rejected",()=>{const x=fresh();x.bundle.projectId="OTHER";denied(()=>run(x),"BUNDLE");});
 t("Unsealed or changed bundle rejected",()=>{const x=seal(fresh());x.bundle.operations[0].values=["tamper"];denied(()=>build(x,digest),"BUNDLE_NOT_READY");});
 t("Conflicting or duplicate READY entries blocked",()=>{const x=seal(fresh());x.catalog.entries.push(clone(x.catalog.entries[0]));denied(()=>build(x,digest),"BUNDLE_NOT_READY");});
 t("Merged bundle not planned again",()=>{const x=fresh();x.catalog.receipts.push({bundleId:"B"});denied(()=>run(x),"EXISTING_RECEIPT");});
 t("Unverified dependency rejected",()=>{const x=fresh();x.bundle.dependencies=["D"];denied(()=>run(x),"DEPENDENCY_UNVERIFIED");});
 t("Verified dependency TMP reference resolved",()=>{const x=fresh();x.bundle.dependencies=["D"];x.bundle.operations[1].values[1]="TMP-Z-D-1";x.catalog.receipts=[{bundleId:"D",verified:true,projectId:"P",resultRevision:14,mapping:{"TMP-Z-D-1":"EVD-001"}}];ok(run(x).plan.targets.find(t=>t.id==="F").after.includes("New claim | EVD-001"));});
 t("Wrong TMP namespace and duplicate operations blocked",()=>{const x=fresh();x.bundle.operations[0].id="TMP-X-B-1";denied(()=>run(x),"TEMP_ID");const y=fresh();y.bundle.operations.push(clone(y.bundle.operations[0]));denied(()=>run(y),"DUPLICATE_OPERATION");});
 t("Unknown and embedded TMP references fail closed",()=>{for(const v of ["TMP-X-Y-1","prefix TMP-A-B-1"]){const x=fresh();x.bundle.operations[1].values[1]=v;denied(()=>run(x));}});
 t("Different fields preserve concurrent update",()=>{const x=fresh();x.snapshot.files["context/findings.md"].text=x.snapshot.files["context/findings.md"].text.replace("EVD-001","EVD-009");x.bundle.operations=[{kind:"update",path:"context/findings.md",id:"FND-001",base:["A","EVD-001"],values:["B","EVD-001"]}];ok(run(x).plan.targets[0].after.includes("| FND-001 | B | EVD-009 |"));});
 t("Same-field conflict blocks entire proposal",()=>{const x=fresh();x.bundle.operations=[{kind:"update",path:"context/findings.md",id:"FND-001",base:["old","EVD-001"],values:["B","EVD-001"]}];denied(()=>run(x),"FIELD_CONFLICT");});
 t("Already applied field produces no-op",()=>{const x=fresh();x.bundle.operations=[{kind:"update",path:"context/findings.md",id:"FND-001",base:["old","EVD-001"],values:["A","EVD-001"]}];ok(run(x).plan.targets.length===0);});
 t("Unknown path and delete operation denied",()=>{const x=fresh();x.bundle.operations[0].path="context/project.md";denied(()=>run(x),"OPERATION");const y=fresh();y.bundle.operations[0].kind="delete";denied(()=>run(y),"OPERATION");});
 t("Markdown injection and ambiguous tables rejected",()=>{const x=fresh();x.bundle.operations[0].values=["x | y"];denied(()=>run(x),"OPERATION");const y=fresh();y.snapshot.files["context/evidence.md"].text+="| unexpected |\n";denied(()=>run(y),"TABLE_ROW");});
 t("Exact duplicate payload requires review",()=>{const x=fresh();x.bundle.operations[0].values=["S"];denied(()=>run(x),"DUPLICATE_PAYLOAD_REVIEW");});
 t("Same table add followed by update preserves row",()=>{const x=fresh();x.bundle.operations.push({kind:"update",path:"context/findings.md",id:"FND-001",base:["A","EVD-001"],values:["Updated","EVD-001"]});ok(run(x).plan.targets.find(t=>t.id==="F").after.includes("| FND-001 | Updated | EVD-001 |"));});
 t("Approval envelope verifies exact proposal and plan",()=>{const p=run(fresh());ok(canon(verify(approve(p),digest))===canon(p.plan));});
 t("Unapproved proposal cannot become executable plan",()=>{denied(()=>verify(run(fresh()),digest),"APPROVAL_REQUIRED");});
 t("Tampered approval or plan rejected",()=>{const p=approve(run(fresh()));p.proposal.plan.targets[0].after+="bad";denied(()=>verify(p,digest),"APPROVAL_DIGEST");const q=approve(run(fresh()));q.proposal.bundleDigest="different";denied(()=>verify(q,digest),"APPROVAL_DIGEST");});
 return {passed:tests.filter(t=>t.status==="PASS").length,failed:tests.filter(t=>t.status==="FAIL").length,tests};
}
const r=runPlannerTests(buildMergeProposal,verifyApprovedProposal);console.log(JSON.stringify(r,null,2));if(r.failed)process.exitCode=1;
