// Structured merge execution; trusted inputs remain operator-owned.
function ExecuteApprovedProposal(store,cfg,readApproval,readFreshInput){
 "use strict";
 const need=(v,e)=>{if(!v)throw Error(e);};
 const canonical=x=>JSON.stringify((function sort(v){return Array.isArray(v)?v.map(sort):v&&typeof v==="object"?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sort(v[k])])):v;})(x));
 const digest=x=>store.digest(x);
 need(typeof readApproval==="function"&&typeof readFreshInput==="function","APPROVAL_INPUT_REQUIRED");
 const envelope=readApproval();
 const plan=verifyApprovedProposal(envelope,digest);
 return MemoryMergeService(store,cfg,plan,function(lockedPlan){
  // Only called before a fresh journal is written. Durable recovery uses the existing plan.
  const current=readApproval();
  const currentPlan=verifyApprovedProposal(current,digest);
  need(canonical(current)===canonical(envelope)&&canonical(currentPlan)===canonical(lockedPlan),"APPROVAL_CHANGED");
  const input=readFreshInput();
  need(input&&input.snapshot&&input.catalog&&input.bundle,"FRESH_INPUT_REQUIRED");
  const refreshed=buildMergeProposal({...input,timestamp:lockedPlan.timestamp},digest);
  need(canonical(refreshed)===canonical(envelope.proposal),"PROPOSAL_STALE");
  // Verify every supplied registry file against actual Main, including untouched files.
  need(store.read(cfg.projectFileId)===input.snapshot.projectText,"STALE_PROJECT");
  for(const [path,file] of Object.entries(input.snapshot.files)){
   need(Object.prototype.hasOwnProperty.call(cfg.targets,path)&&cfg.targets[path]===file.id,"REGISTRY_TARGET_NOT_ALLOWED");
   need(store.read(file.id)===file.text,"REGISTRY_CONTENT_CHANGED");
  }
 });
}
if(typeof module!=='undefined'){const {MemoryMergeService}=require('./core.js');const {buildMergeProposal,verifyApprovedProposal}=require('./planner.js');module.exports={ExecuteApprovedProposal: function(...args){return (function(MemoryMergeService,buildMergeProposal,verifyApprovedProposal){return (function ExecuteApprovedProposal(store,cfg,readApproval,readFreshInput){
 "use strict";
 const need=(v,e)=>{if(!v)throw Error(e);};
 const canonical=x=>JSON.stringify((function sort(v){return Array.isArray(v)?v.map(sort):v&&typeof v==="object"?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sort(v[k])])):v;})(x));
 const digest=x=>store.digest(x);
 need(typeof readApproval==="function"&&typeof readFreshInput==="function","APPROVAL_INPUT_REQUIRED");
 const envelope=readApproval();
 const plan=verifyApprovedProposal(envelope,digest);
 return MemoryMergeService(store,cfg,plan,function(lockedPlan){
  // Only called before a fresh journal is written. Durable recovery uses the existing plan.
  const current=readApproval();
  const currentPlan=verifyApprovedProposal(current,digest);
  need(canonical(current)===canonical(envelope)&&canonical(currentPlan)===canonical(lockedPlan),"APPROVAL_CHANGED");
  const input=readFreshInput();
  need(input&&input.snapshot&&input.catalog&&input.bundle,"FRESH_INPUT_REQUIRED");
  const refreshed=buildMergeProposal({...input,timestamp:lockedPlan.timestamp},digest);
  need(canonical(refreshed)===canonical(envelope.proposal),"PROPOSAL_STALE");
  // Verify every supplied registry file against actual Main, including untouched files.
  need(store.read(cfg.projectFileId)===input.snapshot.projectText,"STALE_PROJECT");
  for(const [path,file] of Object.entries(input.snapshot.files)){
   need(Object.prototype.hasOwnProperty.call(cfg.targets,path)&&cfg.targets[path]===file.id,"REGISTRY_TARGET_NOT_ALLOWED");
   need(store.read(file.id)===file.text,"REGISTRY_CONTENT_CHANGED");
  }
 });
})(...args);})(MemoryMergeService,buildMergeProposal,verifyApprovedProposal);}};}
