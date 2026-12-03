// Advisory semantic review; never an approval or write capability.
function MemoryReviewRequest(input,proposal,policy,sources,digest,build){
 "use strict";
 const need=(v,e)=>{if(!v)throw Error(e);};
 const obj=x=>x&&typeof x==="object"&&!Array.isArray(x), own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
 const hex=x=>typeof x==="string"&&/^[0-9a-f]{64}$/.test(x);
 const canon=x=>JSON.stringify((function sort(v){return Array.isArray(v)?v.map(sort):obj(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sort(v[k])])):v;})(x));
 const hash=x=>digest(canon(x));
 need(obj(policy)&&policy.enabled===true&&id(policy.policyId)&&id(policy.reviewerId)&&Array.isArray(policy.exportPaths)&&policy.exportPaths.length<=100&&policy.exportPaths.every(p=>typeof p==="string")&&new Set(policy.exportPaths).size===policy.exportPaths.length,"REVIEW_POLICY");
 need(typeof build==="function"&&typeof digest==="function"&&obj(input)&&obj(proposal)&&Array.isArray(sources)&&sources.length<=100,"REVIEW_INPUT");
 const refreshed=build(input,digest);
 need(canon(refreshed)===canon(proposal),"REVIEW_PROPOSAL_STALE");
 need(obj(input.snapshot)&&obj(input.bundle)&&Array.isArray(input.bundle.operations)&&input.bundle.operations.length<=100,"REVIEW_OPERATIONS");
 const p=proposal.plan,b=input.bundle;
 const known=new Set(),sourceRows=[];
 for(const s of sources){
  need(obj(s)&&id(s.sourceId)&&!known.has(s.sourceId)&&typeof s.locator==="string"&&s.locator.length>0&&s.locator.length<=1000&&typeof s.excerpt==="string"&&s.excerpt.length>0&&s.excerpt.length<=4000&&typeof s.observedAt==="string"&&!isNaN(Date.parse(s.observedAt))&&["CHECKED","UNVERIFIED","UNAVAILABLE"].includes(s.status)&&typeof s.exportCleared==="boolean"&&Array.isArray(s.operationIds)&&s.operationIds.length>0&&new Set(s.operationIds).size===s.operationIds.length&&s.operationIds.every(x=>b.operations.some(o=>o.id===x)),"REVIEW_SOURCE");
  known.add(s.sourceId);sourceRows.push({sourceId:s.sourceId,locator:s.locator,excerpt:s.excerpt,observedAt:s.observedAt,status:s.status,exportCleared:s.exportCleared,operationIds:[...s.operationIds].sort()});
 }
 sourceRows.sort((a,b)=>a.sourceId<b.sourceId?-1:a.sourceId>b.sourceId?1:0);
 const evidencePath="context/evidence.md", findingsPaths=new Set(["context/findings.md","context/hypotheses.md","context/risks.md"]);
 const blockedPaths=new Set(["context/project.md","context/schema.md","context/memory.md","context/sync-journal.md"]);
 const protectedPaths=new Set(["context/decisions.md","context/bookings.md","context/budget.md","context/quotes.md","context/itinerary.md","context/options.md","context/preferences.md","context/objectives.md","context/backlog.md","context/artifacts.md"]);
 const riskRank={LOW:0,MEDIUM:1,HIGH:2,BLOCKED:3};let risk="LOW";
 function riskMax(x){if(riskRank[x]>riskRank[risk])risk=x;}
 function cells(line){return line.startsWith("|")&&line.endsWith("|")?line.slice(1,-1).split("|").map(x=>x.trim()):null;}
 function getRow(text,k){const a=text.split("\n").map(cells).filter(x=>x&&x[0]===k);need(a.length<=1,"REVIEW_ROW_AMBIGUOUS");return a[0]??null;}
 const operations=[];
 for(const o of b.operations){
  const f=input.snapshot.files[o.path],target=p.targets.find(t=>t.path===o.path);
  need(f&&Array.isArray(f.columns)&&typeof f.text==="string","REVIEW_TABLE");
  const finalId=o.kind==="add"?p.mapping[o.id]:o.id;
  need(typeof finalId==="string","REVIEW_ID");
  const current=getRow(f.text,finalId),after=getRow(target?.after??f.text,finalId);
  need(after&&after.length===f.columns.length&&(o.kind==="add"?!current:!!current),"REVIEW_ROW");
  let r="HIGH",reason="UNCLASSIFIED_OR_PROTECTED";
  if(blockedPaths.has(o.path)||!["add","update"].includes(o.kind)){r="BLOCKED";reason="PROHIBITED_OPERATION";}
  else if(protectedPaths.has(o.path)){r="HIGH";reason="USER_DECISION_OR_OPERATIONAL_RECORD";}
  else if(o.path===evidencePath&&o.kind==="add"){r="LOW";reason="EVIDENCE_APPEND_CANDIDATE";}
  else if(o.path===evidencePath||findingsPaths.has(o.path)){r="MEDIUM";reason="RESEARCH_CONTENT_CHANGE";}
  // Low risk is strictly a candidate; source provenance/meaning is not proven by a path.
  const attached=sourceRows.filter(s=>s.operationIds.includes(o.id));
  if(!attached.some(s=>s.status==="CHECKED")&&r==="LOW"){r="MEDIUM";reason="SOURCE_NOT_CHECKED";}
  riskMax(r);
  operations.push({operationId:o.id,formalId:finalId,path:o.path,kind:o.kind,columns:f.columns,current,proposed:after,risk:r,reason,sourceIds:attached.map(s=>s.sourceId)});
 }
 const exportAllowed=policy.externalExportAuthorized===true&&operations.every(o=>policy.exportPaths.includes(o.path)&&o.risk!=="HIGH"&&o.risk!=="BLOCKED")&&sourceRows.every(s=>s.exportCleared===true);
 const request={format:"memory-semantic-review-v1",projectId:p.projectId,bundleId:p.bundleId,mrId:p.mrId,proposalDigest:hash(proposal),policyDigest:hash(policy),reviewerId:policy.reviewerId,risk,exportAllowed,operations,sources:sourceRows.map(({exportCleared,...s})=>s)};
 need(canon(request).length<=200000,"REVIEW_SIZE");
 return {request,requestDigest:hash(request),requiresOwnerApproval:true};
}
function EvaluateMemoryReview(packet,response,policy,digest){
 "use strict";
 const need=(v,e)=>{if(!v)throw Error(e);},obj=x=>x&&typeof x==="object"&&!Array.isArray(x);
 const canon=x=>JSON.stringify((function sort(v){return Array.isArray(v)?v.map(sort):obj(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sort(v[k])])):v;})(x));
 const hash=x=>digest(canon(x)), r=packet?.request;
 need(obj(r)&&r.format==="memory-semantic-review-v1"&&packet.requestDigest===hash(r)&&r.policyDigest===hash(policy)&&policy.enabled===true&&r.reviewerId===policy.reviewerId&&Array.isArray(r.operations)&&Array.isArray(r.sources),"REVIEW_PACKET");
 const result=(status,reasons)=>({format:"memory-review-assessment-v1",status,risk:r.risk,requestDigest:packet.requestDigest,proposalDigest:r.proposalDigest,reasons,requiresOwnerApproval:true,writeAuthorized:false});
 if(r.risk==="BLOCKED")return result("BLOCKED",["PROHIBITED_OPERATION"]);
 if(!response)return result("REVIEW_REQUIRED",["NO_REVIEW"]);
 need(obj(response)&&response.format==="memory-semantic-response-v1"&&response.requestDigest===packet.requestDigest&&response.proposalDigest===r.proposalDigest&&response.reviewerId===policy.reviewerId&&["PASS","CONCERNS","REJECT","ABSTAIN"].includes(response.verdict)&&Array.isArray(response.items)&&response.items.length===r.operations.length,"REVIEW_RESPONSE");
 // Reject unknown authority-bearing fields. Reviewer result can NEVER create an approval.
 need(Object.keys(response).every(k=>["format","requestDigest","proposalDigest","reviewerId","verdict","items"].includes(k)),"REVIEW_RESPONSE_FIELD");
 const seen=new Set(),reasons=[];
 for(const i of response.items){
  need(obj(i)&&Object.keys(i).every(k=>["operationId","verdict","sourceIds","reason"].includes(k))&&typeof i.reason==="string"&&i.reason.trim().length>0&&i.reason.length<=1000&&["SUPPORTED","CONTRADICTED","INSUFFICIENT","DUPLICATE","AUTHORITY_REQUIRED"].includes(i.verdict)&&Array.isArray(i.sourceIds)&&new Set(i.sourceIds).size===i.sourceIds.length,"REVIEW_ITEM");
  const o=r.operations.find(x=>x.operationId===i.operationId);
  need(o&&!seen.has(i.operationId)&&i.sourceIds.every(x=>o.sourceIds.includes(x)),"REVIEW_ITEM_SCOPE");seen.add(i.operationId);
  if(i.verdict!=="SUPPORTED")reasons.push(i.operationId+":"+i.verdict);
  else if(!i.sourceIds.length||!i.sourceIds.every(k=>r.sources.some(s=>s.sourceId===k&&s.status==="CHECKED")))reasons.push(i.operationId+":SOURCE_UNVERIFIED");
 }
 if(response.verdict==="REJECT"||response.items.some(i=>i.verdict==="CONTRADICTED"))return result("REJECTED",reasons.length?reasons:["REVIEW_REJECTED"]);
 if(response.verdict!=="PASS"||reasons.length)return result("REVIEW_REQUIRED",reasons.length?reasons:[response.verdict]);
 if(r.risk==="HIGH")return result("OWNER_REQUIRED",["HIGH_RISK"]);
 return result("REVIEW_PASS",[]);
}
if(typeof module!=='undefined')module.exports={MemoryReviewRequest,EvaluateMemoryReview};
