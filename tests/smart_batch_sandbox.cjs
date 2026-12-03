const {createHash}=require('node:crypto');
const {ReviewSlotJob,RunReviewMergeBatch}=require('../service/smart_batch.js');
const {buildMergeProposal}=require('../service/planner.js');
const {MemoryReviewRequest,EvaluateMemoryReview}=require('../service/review.js');
const {ReviewProviderCall}=require('../service/provider.js');
function runSmartTests(slotJob,batch,api,digest){
 const ok=(v,m="assertion")=>{if(!v)throw Error(m);},clone=x=>JSON.parse(JSON.stringify(x)),canon=x=>JSON.stringify((function sort(v){return Array.isArray(v)?v.map(sort):v&&typeof v==="object"?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sort(v[k])])):v;})(x)),hash=x=>digest(canon(x));
 const now=Date.parse("2026-12-03T01:00:00Z"),ptext="- project_id: P\n- status: INITIALIZED\n- memory_protocol: branch-v1\n- merge_mode: ENFORCED_SERVICE\n- revision: 15\n- sync_state: CLEAN\n- last_batch_id: old\n- last_updated: 2026-12-01T00:00:00Z\n";
 function fixture(){
  const b={projectId:"P",bundleId:"B",branchId:"A",mrId:"MR_B",baseRevision:15,dependencies:[],operations:[{kind:"add",path:"context/evidence.md",id:"TMP-A-B-1",values:["public evidence"]}]};
  const input={snapshot:{projectId:"P",projectText:ptext,revision:15,registryComplete:true,retiredIds:[],files:{"context/evidence.md":{id:"E",prefix:"EVD",columns:["ID","Claim"],text:"# Evidence\n| ID | Claim |\n|---|---|\n| EVD-001 | old |\n"}}},catalog:{projectId:"P",revision:15,lastBatchId:"old",complete:true,stable:true,journalClean:true,entries:[{bundleId:"B",mrId:"MR_B",state:"READY",sealedDigest:hash(b)}],receipts:[]},bundle:b,timestamp:"2026-12-03T01:00:00Z"};
  const policy={enabled:true,policyId:"RP",reviewerId:"R",externalExportAuthorized:true,exportPaths:["context/evidence.md"]},sources=[{sourceId:"S",locator:"https://example.com",excerpt:"public evidence",observedAt:"2026-12-03T00:30:00Z",status:"CHECKED",exportCleared:true,operationIds:["TMP-A-B-1"]}];
  const packet=api.prepare(input,api.build(input,digest),policy,sources,digest,api.build);
  const provider={enabled:true,kind:"OPENAI",model:"test-model",maxOutputTokens:1024,maxInputChars:20000};
  const consent={format:"memory-review-export-consent-v1",authorized:true,projectId:"P",requestDigest:packet.requestDigest,providerDigest:hash(provider),validFrom:"2026-12-03T00:30:00Z",expiresAt:"2026-12-03T01:30:00Z"};
  const ctx={packet,policy,provider,consent};
  const response={format:"memory-semantic-response-v1",requestDigest:packet.requestDigest,proposalDigest:packet.request.proposalDigest,reviewerId:"R",verdict:"PASS",items:[{operationId:"TMP-A-B-1",verdict:"SUPPORTED",sourceIds:["S"],reason:"supports observation"}]};
  let slot={format:"review-slot-v1",state:"EMPTY"},locked=false,calls=0,writes=0,clock=now;
  const io={digest,now:()=>clock,tryLock(){if(locked)return false;locked=true;return true;},releaseLock(){locked=false;},readSlot(){ok(locked);return clone(slot);},writeSlot(v){ok(locked);slot=clone(v);writes++;},send(){ok(!locked);calls++;return {status:200,body:JSON.stringify({choices:[{finish_reason:"stop",message:{role:"assistant",content:JSON.stringify(response)}}]})};}};
  const call=(c,send)=>api.provider(c,send,()=>"test-key-only",clock,digest,api.evaluate);
  const run=(allow=true,read=()=>clone(ctx),cb=call)=>slotJob(io,read,cb,api.evaluate,allow);
  return {input,ctx,sources,response,io,run,call,get slot(){return slot},set slot(v){slot=v},get calls(){return calls},get writes(){return writes},set clock(v){clock=v}};
 }
 const tests=[];function t(name,fn){try{fn();tests.push({name,status:"PASS"});}catch(e){tests.push({name,status:"FAIL",error:e.message});}}
 function deny(f,code){let e;try{f();}catch(x){e=x;}ok(e&&(!code||e.message===code),"expected "+code+" got "+e?.message);}
 t("Real provider result reserved then persisted; exact cache avoids repeated call",()=>{const x=fixture();ok(x.run().status==="REVIEWED"&&x.slot.state==="COMPLETE"&&x.calls===1&&x.writes===2);ok(x.run(false).status==="CACHED"&&x.calls===1&&x.writes===2);});
 t("No call budget never reserves or sends",()=>{const x=fixture();ok(x.run(false).status==="CALL_BUDGET"&&x.calls===0&&x.writes===0);});
 t("Provider consent rejection does not reserve",()=>{const x=fixture();x.ctx.consent.authorized=false;deny(()=>x.run(),"EXPORT_CONSENT");ok(x.writes===0&&x.calls===0);});
 t("Lost reservation write acknowledgement prevents transmission and retry",()=>{const x=fixture(),w=x.io.writeSlot;x.io.writeSlot=v=>{w(v);throw Error("LOST");};deny(()=>x.run(),"PROVIDER_TRANSPORT_FAILED");ok(x.calls===0&&x.slot.state==="RESERVED");ok(x.run().status==="REVIEW_UNCERTAIN");});
 t("Unknown network outcome remains reserved, no automatic retry",()=>{const x=fixture();x.io.send=()=>{throw Error("network");};deny(()=>x.run(),"PROVIDER_TRANSPORT_FAILED");ok(x.slot.state==="RESERVED"&&x.run().status==="REVIEW_UNCERTAIN");});
 t("Lost completed write acknowledgement is recoverable by exact cache",()=>{const x=fixture(),w=x.io.writeSlot;x.io.writeSlot=v=>{w(v);if(v.state==="COMPLETE")throw Error("LOST");};deny(()=>x.run(),"LOST");ok(x.run().status==="CACHED"&&x.calls===1);});
 t("Changed consent before reservation stops transmission",()=>{const x=fixture();let n=0;deny(()=>x.run(true,()=>{const c=clone(x.ctx);if(++n===2)c.consent.authorized=false;return c;}),"PROVIDER_TRANSPORT_FAILED");ok(x.calls===0&&x.writes===0);});
 t("Changed context after transmission leaves uncertain slot",()=>{const x=fixture();let n=0;deny(()=>x.run(true,()=>{const c=clone(x.ctx);if(++n===3)c.consent.authorized=false;return c;}),"REVIEW_SLOT_STALE");ok(x.calls===1&&x.slot.state==="RESERVED");});
 t("Tampered cache result denied",()=>{const x=fixture();x.run();x.slot.result.response.items[0].sourceIds=["fake"];deny(()=>x.run(),"REVIEW_SLOT_STALE");ok(x.calls===1);});
 t("Changed provider or consent cannot reuse slot",()=>{const x=fixture();x.run();x.ctx.provider.model="new-model";deny(()=>x.run(),"REVIEW_SLOT_STALE");ok(x.calls===1);});
 t("Duplicate concurrent send sees reserved slot",()=>{const x=fixture(),send=x.io.send;x.io.send=req=>{ok(x.run().status==="REVIEW_UNCERTAIN");return send(req);};ok(x.run().status==="REVIEWED"&&x.calls===1);});
 t("High-risk or missing export clearance rejected before send",()=>{const x=fixture();x.ctx.packet.request.risk="HIGH";x.ctx.packet.requestDigest=hash(x.ctx.packet.request);deny(()=>x.run(),"REVIEW_SLOT_SCOPE");ok(x.calls===0);});
 function queue(ids=["A","B","C"]){
  let revision=15,calls=0,execs=0,reads=0;const receipts=[],bundles={},states={};for(const k of ids){bundles[k]={projectId:"P",bundleId:k,mrId:"MR_"+k,operations:[{kind:"add",path:"context/evidence.md"}]};states[k]="READY";}
  const io={now:()=>now,readState(){reads++;return {snapshot:{projectId:"P",revision,projectText:String(revision)},scan:{projectText:String(revision),catalog:{projectId:"P",revision,complete:true,stable:true,journalClean:true,entries:ids.map(k=>({bundleId:k,mrId:"MR_"+k,state:states[k]})),receipts:clone(receipts)},selectedBundles:bundles}};},review(k,reserve){if(!reserve())return {status:"CALL_BUDGET"};calls++;return {status:"REVIEWED",result:{assessment:{status:"REVIEW_PASS"}}};},eligible(k){return {planDigest:"plan-"+k,resultRevision:revision+1};},execute(k,r,p){execs++;revision++;states[k]="MERGED";const receipt={projectId:"P",bundleId:k,mrId:"MR_"+k,resultRevision:revision,planDigest:p.planDigest,verified:true};receipts.push(receipt);return {status:"MERGED",receipt};}};
  return {io,bundles,states,receipts,get calls(){return calls},get execs(){return execs},get reads(){return reads}};
 }
 const run=(x,o={})=>batch(x.io,{projectId:"P",maxCalls:2,...o});
 t("Batch call budget bounded and independent of merge budget",()=>{const x=queue(),r=run(x);ok(r.callReservations===2&&r.merged===2&&x.calls===2&&r.items[2].status==="CALL_BUDGET");});
 t("Cached review can merge without external call budget",()=>{const x=queue();x.io.review=()=>({status:"CACHED",result:{assessment:{status:"REVIEW_PASS"}}});ok(run(x,{maxCalls:0}).merged===3&&x.calls===0);});
 t("Missing attestation does not authorize writes",()=>{const x=queue();x.io.eligible=()=>null;const r=run(x);ok(r.merged===0&&x.execs===0&&r.items[0].status==="ATTESTATION_OR_POLICY_REQUIRED");});
 t("High-risk changes bypass reviewer and go manual",()=>{const x=queue(["A"]);x.bundles.A.operations[0].path="context/bookings.md";const r=run(x);ok(r.items[0].status==="MANUAL_REVIEW"&&x.calls===0&&x.execs===0);});
 t("Review uncertainty stops whole batch",()=>{const x=queue();x.io.review=()=>({status:"REVIEW_UNCERTAIN"});ok(run(x).status==="STOP_REVIEW"&&x.execs===0);});
 t("Non-PASS review remains manual",()=>{const x=queue();x.io.review=()=>({status:"CACHED",result:{assessment:{status:"REJECTED"}}});ok(run(x).merged===0&&x.execs===0);});
 t("Lost merge response stops subsequent candidates",()=>{const x=queue();x.io.execute=()=>{throw Error("lost");};ok(run(x).status==="STOP_AND_CHECK_JOURNAL"&&x.calls===1);});
 t("Receipt missing on next scan prevents further calls",()=>{const x=queue(),read=x.io.readState;x.io.readState=()=>{const s=read();if(s.snapshot.revision>15)s.scan.catalog.receipts=[];return s;};ok(run(x).status==="RECEIPT_RECHECK_FAILED"&&x.calls===1);});
 t("Priority does not bypass dependency state",()=>{const x=queue();x.states.C="DEPENDENCY";const r=run(x,{priority:["C","B"]});ok(r.items[0].bundleId==="B"&&!r.items.some(i=>i.bundleId==="C"));});
 t("Execution receipt mismatch stops",()=>{const x=queue();x.io.execute=()=>({status:"MERGED",receipt:{bundleId:"bad"}});ok(run(x).status==="STOP_AND_CHECK_JOURNAL");});
 t("Incomplete catalog cannot start calls",()=>{const x=queue(),read=x.io.readState;x.io.readState=()=>{const s=read();s.scan.catalog.complete=false;return s;};ok(run(x).status==="UNVERIFIED_STATE"&&x.calls===0);});
 return {passed:tests.filter(t=>t.status==="PASS").length,failed:tests.filter(t=>t.status==="FAIL").length,tests};
}
const r=runSmartTests(ReviewSlotJob,RunReviewMergeBatch,{build:buildMergeProposal,prepare:MemoryReviewRequest,evaluate:EvaluateMemoryReview,provider:ReviewProviderCall},v=>createHash('sha256').update(v,'utf8').digest('hex'));console.log(JSON.stringify(r,null,2));if(r.failed)process.exitCode=1;
