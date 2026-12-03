// Bounded review batch and durable review slot. Trusted adapter required.
function ReviewSlotJob(io,readContext,callProvider,evaluate,allowCall){
 "use strict";
 const need=(v,e)=>{if(!v)throw Error(e);};
 const canon=x=>JSON.stringify((function sort(v){return Array.isArray(v)?v.map(sort):v&&typeof v==="object"?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sort(v[k])])):v;})(x));
 const hash=x=>io.digest(canon(x)),equal=(a,b)=>canon(a)===canon(b);
 function locked(fn){if(!io.tryLock())throw Error("REVIEW_SLOT_BUSY");try{return fn();}finally{io.releaseLock();}}
 const empty={format:"review-slot-v1",state:"EMPTY"};
 function contextKey(c){
  need(c&&c.packet?.request&&c.packet.requestDigest===hash(c.packet.request)&&c.packet.request.policyDigest===hash(c.policy)&&c.packet.request.risk==="LOW"&&c.packet.request.exportAllowed===true,"REVIEW_SLOT_SCOPE");
  return {projectId:c.packet.request.projectId,bundleId:c.packet.request.bundleId,requestDigest:c.packet.requestDigest,providerDigest:hash(c.provider),consentDigest:hash(c.consent)};
 }
 function checkResult(c,result){
  need(result?.format==="memory-provider-review-result-v1"&&result.requestDigest===c.packet.requestDigest&&result.providerDigest===hash(c.provider)&&result.provider===c.provider.kind&&result.model===c.provider.model&&result.writeAuthorized===false&&result.requiresOwnerAttestation===true,"REVIEW_SLOT_RESULT");
  const a=evaluate(c.packet,result.response,c.policy,io.digest);
  need(equal(a,result.assessment),"REVIEW_SLOT_ASSESSMENT");
  return result;
 }
 function save(record){io.writeSlot(record);need(equal(io.readSlot(),record),"REVIEW_SLOT_READBACK");}
 const initial=locked(()=>{
  const c=readContext(),key=contextKey(c),slot=io.readSlot();
  need(slot?.format==="review-slot-v1","REVIEW_SLOT_FORMAT");
  if(slot.state==="COMPLETE"){need(Number.isSafeInteger(slot.reservedAt)&&Number.isSafeInteger(slot.completedAt)&&slot.reservedAt>=0&&slot.completedAt>=slot.reservedAt&&slot.completedAt<=io.now(),"REVIEW_SLOT_TIME");need(equal(slot.key,key)&&slot.resultDigest===hash(slot.result),"REVIEW_SLOT_STALE");return {cached:checkResult(c,slot.result),context:c,key};}
  if(slot.state==="RESERVED")return {blocked:true};
  need(equal(slot,empty),"REVIEW_SLOT_STATE");
  return {context:c,key};
 });
 if(initial.cached)return {status:"CACHED",result:initial.cached};
 if(initial.blocked)return {status:"REVIEW_UNCERTAIN"};
 if(!allowCall)return {status:"CALL_BUDGET"};
 let reserved=false;
 const result=callProvider(initial.context,request=>{
  need(!reserved,"REVIEW_SLOT_DUPLICATE_SEND");
  locked(()=>{
   const fresh=readContext();
   need(equal(fresh,initial.context)&&equal(io.readSlot(),empty),"REVIEW_SLOT_CHANGED");
   const now=io.now(),until=Date.parse(fresh.consent?.expiresAt),from=Date.parse(fresh.consent?.validFrom);
   need(Number.isFinite(now)&&Number.isFinite(until)&&Number.isFinite(from)&&now>=from&&now<until,"REVIEW_SLOT_CONSENT_EXPIRED");
   save({format:"review-slot-v1",state:"RESERVED",key:initial.key,reservedAt:now});
   reserved=true;
  });
  // Exactly one attempt after a durable reservation. No lock held during transport.
  return io.send(request);
 });
 need(reserved,"REVIEW_SLOT_NO_SEND");
 return locked(()=>{
  const fresh=readContext(),slot=io.readSlot();
  need(equal(fresh,initial.context)&&io.now()<Date.parse(fresh.consent.expiresAt),"REVIEW_SLOT_STALE");
  need(slot.state==="RESERVED"&&equal(slot.key,initial.key),"REVIEW_SLOT_CHANGED");
  checkResult(fresh,result);
  save({format:"review-slot-v1",state:"COMPLETE",key:initial.key,reservedAt:slot.reservedAt,completedAt:io.now(),resultDigest:hash(result),result});
  return {status:"REVIEWED",result};
 });
}
function RunReviewMergeBatch(io,opt){
 "use strict";
 const need=(x,e)=>{if(!x)throw Error(e);};
 const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
 const {projectId,maxAttempts=10,maxMerges=3,maxCalls=2,maxMillis=90000,priority=[]}=opt;
 need(id(projectId)&&[maxAttempts,maxMerges,maxCalls,maxMillis].every(Number.isSafeInteger)&&maxAttempts>=1&&maxAttempts<=20&&maxMerges>=1&&maxMerges<=10&&maxCalls>=0&&maxCalls<=5&&maxMillis>=1&&maxMillis<=180000&&Array.isArray(priority)&&priority.every(id)&&new Set(priority).size===priority.length,"SMART_BATCH_CONFIG");
 const start=io.now(),out={projectId,attempted:0,merged:0,callReservations:0,items:[]},seen=new Set();
 need(Number.isFinite(start),"SMART_CLOCK");
 const expired=()=>{const n=io.now();return !Number.isFinite(n)||n<start||n-start>=maxMillis;};
 const finish=status=>({...out,status});
 let previous=null;
 while(out.attempted<maxAttempts&&out.merged<maxMerges){
  if(expired())return finish("TIME_BUDGET");
  let state;try{state=io.readState();}catch{return finish("SCAN_FAILED");}
  if(state?.status==="BUSY")return finish("BUSY");
  const c=state?.scan?.catalog,s=state?.snapshot;
  if(!c||!s||c.projectId!==projectId||s.projectId!==projectId||c.revision!==s.revision||state.scan.projectText!==s.projectText||c.complete!==true||c.stable!==true||c.journalClean!==true||!Array.isArray(c.entries)||!Array.isArray(c.receipts)||!state.scan.selectedBundles)return finish("UNVERIFIED_STATE");
  const ids=c.entries.map(e=>e.bundleId);if(ids.some(k=>!id(k))||new Set(ids).size!==ids.length)return finish("AMBIGUOUS_CATALOG");
  if(previous){const rr=c.receipts.filter(r=>r.bundleId===previous.bundleId);if(rr.length!==1||rr[0].verified!==true||rr[0].projectId!==projectId||rr[0].resultRevision!==previous.resultRevision||rr[0].planDigest!==previous.planDigest||c.revision<previous.resultRevision)return finish("RECEIPT_RECHECK_FAILED");previous=null;}
  const rank=k=>{const n=priority.indexOf(k);return n<0?priority.length:n;};
  const e=c.entries.filter(x=>x.state==="READY"&&!seen.has(x.bundleId)).sort((a,b)=>rank(a.bundleId)-rank(b.bundleId)||a.bundleId.localeCompare(b.bundleId))[0];
  if(!e)return finish("NO_MORE_READY_IN_SCAN");
  const k=e.bundleId,b=state.scan.selectedBundles[k];seen.add(k);out.attempted++;
  const item=status=>out.items.push({bundleId:k,status});
  if(!b||b.bundleId!==k||b.mrId!==e.mrId||b.projectId!==projectId)return finish("BUNDLE_IDENTITY");
  if(!Array.isArray(b.operations)||!b.operations.length||b.operations.some(o=>o.kind!=="add"||o.path!=="context/evidence.md")||Object.prototype.hasOwnProperty.call(b,"supersedes")){item("MANUAL_REVIEW");continue;}
  if(expired())return finish("TIME_BUDGET");
  let review;
  try{
   review=io.review(k,()=>{if(out.callReservations>=maxCalls||expired())return false;out.callReservations++;return true;});
  }catch{item("REVIEW_UNCONFIRMED");return finish("STOP_REVIEW");}
  if(!review||!["CACHED","REVIEWED","REVIEW_REQUIRED","CALL_BUDGET","REVIEW_UNCERTAIN"].includes(review.status)){item("REVIEW_UNCONFIRMED");return finish("STOP_REVIEW");}
  if(review.status==="REVIEW_UNCERTAIN"){item(review.status);return finish("STOP_REVIEW");}
  if(!["CACHED","REVIEWED"].includes(review.status)){item(review.status);continue;}
  if(review.result?.assessment?.status!=="REVIEW_PASS"){item("MANUAL_REVIEW");continue;}
  let plan;try{plan=io.eligible(k,review.result);}catch{item("ATTESTATION_OR_POLICY_REQUIRED");continue;}
  if(!plan){item("ATTESTATION_OR_POLICY_REQUIRED");continue;}
  if(expired())return finish("TIME_BUDGET");
  let r;try{r=io.execute(k,review.result,plan);}catch{item("EXECUTION_UNCONFIRMED");return finish("STOP_AND_CHECK_JOURNAL");}
  if(r?.status==="BUSY"||r?.status==="RECOVERY_REQUIRED"){item(r.status);return finish(r.status);}
  if(!["MERGED","ALREADY_MERGED"].includes(r?.status)||r.receipt?.projectId!==projectId||r.receipt?.bundleId!==k||r.receipt?.mrId!==e.mrId||r.receipt?.planDigest!==plan.planDigest||r.receipt?.resultRevision!==plan.resultRevision){item("RESULT_UNCONFIRMED");return finish("STOP_AND_CHECK_JOURNAL");}
  previous=r.receipt;if(r.status==="MERGED")out.merged++;item(r.status);
 }
 return finish(out.merged>=maxMerges?"MERGE_LIMIT":"ATTEMPT_LIMIT");
}
if(typeof module!=='undefined')module.exports={ReviewSlotJob,RunReviewMergeBatch};
