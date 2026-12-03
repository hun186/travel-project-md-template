// Bounded synchronous batch controller. No approval authority or storage implementation.
function runMemoryBatch(io,options){
 "use strict";
 const need=(x,e)=>{if(!x)throw Error(e);},obj=x=>x&&typeof x==="object"&&!Array.isArray(x),id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 const canonical=x=>JSON.stringify((function sort(v){return Array.isArray(v)?v.map(sort):obj(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sort(v[k])])):v;})(x));
 const equal=(a,b)=>canonical(a)===canonical(b);
 const {mode,projectId}=options;
 const maxAttempts=options.maxAttempts??10,maxMerges=options.maxMerges??3,maxMillis=options.maxMillis??90000,priority=options.priority??[];
 need(["PLAN","EXECUTE"].includes(mode)&&id(projectId)&&[maxAttempts,maxMerges,maxMillis].every(Number.isSafeInteger)&&maxAttempts>=1&&maxAttempts<=50&&maxMerges>=1&&maxMerges<=10&&maxMillis>=1&&maxMillis<=180000&&Array.isArray(priority)&&priority.length<=100&&priority.every(id)&&new Set(priority).size===priority.length,"BATCH_OPTIONS");
 const out={mode,projectId,status:"",attempted:0,merged:0,items:[]},visited=new Set();
 const start=io.now();need(Number.isFinite(start),"CLOCK");
 const expired=()=>{const n=io.now();return !Number.isFinite(n)||n<start||n-start>=maxMillis;};
 const stop=s=>({...out,status:s});
 let confirmed=null;
 while(out.attempted<maxAttempts&&(mode==="PLAN"||out.merged<maxMerges)){
  if(expired())return stop("TIME_BUDGET");
  let st;
  try{st=io.readState();}catch{return stop("SCAN_OR_SNAPSHOT_FAILED");}
  if(st?.status==="BUSY")return stop("BUSY");
  const c=st?.scan?.catalog, b=st?.scan?.selectedBundles,s=st?.snapshot;
  if(!obj(c)||!obj(b)||!obj(s)||c.projectId!==projectId||s.projectId!==projectId||c.revision!==s.revision||st.scan.projectText!==s.projectText||c.complete!==true||c.stable!==true||c.journalClean!==true||!Array.isArray(c.entries)||!Array.isArray(c.receipts))return stop("UNVERIFIED_STATE");
  const seen=new Set();
  for(const e of c.entries){if(!obj(e)||!id(e.bundleId)||!id(e.mrId)||seen.has(e.bundleId))return stop("AMBIGUOUS_CATALOG");seen.add(e.bundleId);}
  if(confirmed){
   const rows=c.receipts.filter(r=>r.bundleId===confirmed.bundleId);
   if(rows.length!==1||rows[0].verified!==true||rows[0].projectId!==projectId||rows[0].resultRevision!==confirmed.resultRevision||rows[0].planDigest!==confirmed.planDigest||!equal(rows[0].mapping,confirmed.mapping)||c.revision<confirmed.resultRevision)return stop("RECEIPT_RECHECK_FAILED");
   confirmed=null;
  }
  const rank=x=>{const i=priority.indexOf(x);return i<0?priority.length:i;};
  const ready=c.entries.filter(e=>e.state==="READY"&&!visited.has(e.bundleId)).sort((a,b)=>rank(a.bundleId)-rank(b.bundleId)||(a.bundleId<b.bundleId?-1:a.bundleId>b.bundleId?1:0));
  if(!ready.length)return stop("NO_MORE_READY_IN_SCAN");
  const e=ready[0],k=e.bundleId;
  if(!own(b,k)||b[k]?.bundleId!==k||b[k]?.mrId!==e.mrId||b[k]?.projectId!==projectId)return stop("BUNDLE_IDENTITY");
  visited.add(k);out.attempted++;
  const input=timestamp=>({snapshot:s,catalog:c,bundle:b[k],timestamp});
  if(mode==="PLAN"){
   try{const p=io.build(input(io.timestamp()));out.items.push({bundleId:k,status:"REVIEW_REQUIRED",proposal:p});}
   catch{out.items.push({bundleId:k,status:"PLAN_BLOCKED"});}
   continue;
  }
  let approval,approvedPlan;
  try{
   approval=io.readApproval(k);
   if(approval===null){out.items.push({bundleId:k,status:"REVIEW_REQUIRED"});continue;}
   approvedPlan=io.verifyApproval(approval);
  }catch{return stop("APPROVAL_READ_OR_VERIFY_FAILED");}
  if(approvedPlan?.bundleId!==k||approvedPlan?.mrId!==e.mrId||approvedPlan?.projectId!==projectId)return stop("APPROVAL_IDENTITY");
  let p;
  try{p=io.build(input(approvedPlan.timestamp));}
  catch{out.items.push({bundleId:k,status:"PLAN_BLOCKED"});continue;}
  if(!equal(p,approval.proposal)||!equal(approvedPlan,p.plan)){out.items.push({bundleId:k,status:"STALE_APPROVAL"});continue;}
  if(expired())return stop("TIME_BUDGET");
  let r;
  try{r=io.execute(k,approval);}
  catch{out.items.push({bundleId:k,status:"EXECUTION_UNCONFIRMED"});return stop("STOP_AND_CHECK_JOURNAL");}
  if(r?.status==="BUSY"||r?.status==="RECOVERY_REQUIRED"){out.items.push({bundleId:k,status:r.status});return stop(r.status);}
  if(!["MERGED","ALREADY_MERGED"].includes(r?.status)||r.receipt?.bundleId!==k||r.receipt?.mrId!==e.mrId||r.receipt?.projectId!==projectId||r.receipt?.planDigest!==p.planDigest||r.receipt?.resultRevision!==p.plan.baseRevision+Number(p.plan.targets.length>0)||!equal(r.receipt?.mapping,p.plan.mapping)){
   out.items.push({bundleId:k,status:"RESULT_UNCONFIRMED"});return stop("STOP_AND_CHECK_JOURNAL");
  }
  confirmed=r.receipt;
  if(r.status==="MERGED")out.merged++;
  out.items.push({bundleId:k,status:r.status,resultRevision:r.receipt.resultRevision});
 }
 return stop(mode==="EXECUTE"&&out.merged>=maxMerges?"MERGE_LIMIT":"ATTEMPT_LIMIT");
}
if(typeof module!=='undefined')module.exports={runMemoryBatch};
