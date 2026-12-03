function RuleUpgradePlan(x,digest){
 const need=(v,e)=>{if(!v)throw Error(e)},id=v=>typeof v==="string"&&/^[A-Za-z0-9_-]{1,128}$/.test(v),sha=v=>typeof v==="string"&&/^[0-9a-f]{40}$/.test(v),ver=v=>typeof v==="string"&&/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(v);
 const canon=v=>JSON.stringify((function sort(o){return Array.isArray(o)?o.map(sort):o&&typeof o==="object"?Object.fromEntries(Object.keys(o).sort().map(k=>[k,sort(o[k])])):o})(v));
 const required=[".github/copilot-instructions.md","AGENTS.md","ARCHIVE.md","BOOTSTRAP.md","BRANCH.md","CHATGPT.md","CLAUDE.md","GEMINI.md","MERGE.md","MIGRATION.md","QUEUE.md","SERVICE.md","START.md","SYNC.md","VALIDATION.md"];
 need(x&&["research","travel"].includes(x.family)&&id(x.projectId)&&id(x.upgradeId)&&id(x.projectFileId)&&id(x.journalId)&&x.projectFileId!==x.journalId&&x.manifestsVerified===true&&x.censusComplete===true&&x.pendingCount===0&&Array.isArray(x.rules)&&Array.isArray(x.guards)&&typeof x.projectText==="string"&&ver(x.fromVersion)&&ver(x.toVersion)&&sha(x.fromCommit)&&sha(x.toCommit)&&x.fromCommit!==x.toCommit,"UPGRADE_INPUT");
 if(x.family==="research")required.push("DOMAIN.md");
 const a=x.fromVersion.split(".").map(Number),b=x.toVersion.split(".").map(Number);
 need(a.concat(b).every(Number.isSafeInteger)&&a[0]===b[0]&&a[1]===b[1]&&b[2]>a[2],"UPGRADE_PATCH_ONLY");
 need(typeof x.timestamp==="string"&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(x.timestamp)&&Number.isFinite(Date.parse(x.timestamp)),"UPGRADE_TIME");
 const field=k=>{const v=x.projectText.split("\n").filter(l=>l.startsWith("- "+k+": "));need(v.length===1,"UPGRADE_FIELD");return v[0].slice(k.length+4)};
 const rev=Number(field("revision"));field("last_updated");
 need(field("project_id")===x.projectId&&field("status")==="INITIALIZED"&&field("memory_protocol")==="branch-v1"&&field("merge_mode")==="SUBMIT_ONLY"&&field("sync_state")==="CLEAN"&&field("template_version")===x.fromVersion&&field("template_commit")===x.fromCommit&&/^(0|[1-9]\d*)$/.test(field("revision"))&&Number.isSafeInteger(rev)&&rev<Number.MAX_SAFE_INTEGER-2,"UPGRADE_PROJECT");
 const ids=new Set([x.projectFileId,x.journalId]),paths=new Set(),rules=[],blocked=[];
 const addId=k=>{need(id(k)&&!ids.has(k),"UPGRADE_ID_ALIAS");ids.add(k)};
 const validText=v=>typeof v==="string"&&v.length<=200000;
 for(const r of x.rules){
  need(r&&typeof r.path==="string"&&!paths.has(r.path),"UPGRADE_RULE_PATH");paths.add(r.path);
  if(!required.includes(r.path)){blocked.push({path:r.path,reason:"UNSUPPORTED_RULE_ADDITION"});continue}
  if(r.from===null||r.to===null||r.installed===null){blocked.push({path:r.path,reason:"ADDITION_REMOVAL_OR_MISSING"});continue}
  addId(r.id);need([r.from,r.to,r.installed].every(v=>validText(v)&&v.length>0),"UPGRADE_RULE_TEXT");
  if(r.installed!==r.from)blocked.push({path:r.path,reason:"CUSTOM_OR_STALE"});
  rules.push({path:r.path,id:r.id,before:r.from,after:r.to});
 }
 for(const p of required)if(!paths.has(p))blocked.push({path:p,reason:"MISSING_REQUIRED_RULE"});
 const guards=[],gpaths=new Set();
 need(x.guards.length>0&&x.guards.length<=100,"UPGRADE_GUARD_LIMIT");
 for(const g of x.guards){need(g&&typeof g.path==="string"&&/^(?:context|branches|merge-requests|merge-history|conflicts)\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_.-]+\.md$/.test(g.path)&&g.path!=="context/project.md"&&!gpaths.has(g.path)&&validText(g.text),"UPGRADE_GUARD");gpaths.add(g.path);addId(g.id);guards.push({path:g.path,id:g.id,digest:digest(g.text)});}
 need(gpaths.has("context/sync-journal.md")&&gpaths.has("context/memory.md"),"UPGRADE_GUARDS_REQUIRED");
 if(blocked.length)return {status:"BLOCKED",blocked,writeAuthorized:false};
 rules.sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);guards.sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);
 function project(version,commit,revision,state){let p=x.projectText;for(const [k,v] of Object.entries({template_version:version,template_commit:commit,revision,sync_state:state,last_updated:x.timestamp}))p=p.replace(new RegExp("^- "+k+": .*$","m"),()=>"- "+k+": "+v);return p}
 if(x.workspaceLayoutDigest!==undefined)need(typeof x.workspaceLayoutDigest==="string"&&/^[0-9a-f]{64}$/.test(x.workspaceLayoutDigest),"UPGRADE_LAYOUT_DIGEST");
 if(x.closedHistoryDigest!==undefined)need(typeof x.closedHistoryDigest==="string"&&/^[0-9a-f]{64}$/.test(x.closedHistoryDigest),"UPGRADE_HISTORY_DIGEST");
 const plan={format:"rule-upgrade-plan-v1",...(x.closedHistoryDigest!==undefined?{closedHistoryDigest:x.closedHistoryDigest}:{}),...(x.workspaceLayoutDigest!==undefined?{workspaceLayoutDigest:x.workspaceLayoutDigest}:{}),family:x.family,projectId:x.projectId,upgradeId:x.upgradeId,projectFileId:x.projectFileId,journalId:x.journalId,baseRevision:rev,fromVersion:x.fromVersion,toVersion:x.toVersion,fromCommit:x.fromCommit,toCommit:x.toCommit,projectBefore:x.projectText,projectDuring:project(x.fromVersion,x.fromCommit,rev,"IN_PROGRESS"),projectAfter:project(x.toVersion,x.toCommit,rev+1,"CLEAN"),rollbackDuring:project(x.toVersion,x.toCommit,rev+1,"IN_PROGRESS"),rollbackAfter:project(x.fromVersion,x.fromCommit,rev+2,"CLEAN"),rules,guards};
 need(canon(plan).length<=1000000,"UPGRADE_SIZE");
 return {status:"REVIEW_REQUIRED",plan,digest:digest(canon(plan)),changes:rules.filter(r=>r.before!==r.after).map(r=>({path:r.path,id:r.id,beforeDigest:digest(r.before),afterDigest:digest(r.after)})),writeAuthorized:false};
}
function ExecuteRuleUpgrade(io,input,approval,action){
 const need=(v,e)=>{if(!v)throw Error(e)},canon=v=>JSON.stringify((function sort(o){return Array.isArray(o)?o.map(sort):o&&typeof o==="object"?Object.fromEntries(Object.keys(o).sort().map(k=>[k,sort(o[k])])):o})(v));
 need(["APPLY","ROLLBACK"].includes(action),"UPGRADE_ACTION");
 if(!io.tryLock())return {status:"BUSY"};
 try{
  const d=RuleUpgradePlan(input,v=>io.digest(v));need(d.status==="REVIEW_REQUIRED","UPGRADE_BLOCKED");const p=d.plan,forward=action==="APPLY";
  need(approval?.format===(forward?"owner-rule-upgrade-approval-v1":"owner-rule-rollback-approval-v1")&&approval.approved===true&&approval.projectId===p.projectId&&approval.upgradeId===p.upgradeId&&approval.planDigest===d.digest,"UPGRADE_APPROVAL");
  const safe=()=>{need(io.maintenanceVerified(p.projectId,p.upgradeId)===true&&io.pendingCensusEmpty(p.projectId)===true,"UPGRADE_MAINTENANCE");for(const g of p.guards)need(io.digest(io.read(g.id))===g.digest,"UPGRADE_DATA_CHANGED")};
  safe();
  const source=forward?p.projectBefore:p.projectAfter,during=forward?p.projectDuring:p.rollbackDuring,final=forward?p.projectAfter:p.rollbackAfter,begin=forward?"EMPTY":"APPLIED",pending=forward?"APPLYING":"ROLLING_BACK",done=forward?"APPLIED":"ROLLED_BACK";
  const before=r=>forward?r.before:r.after,after=r=>forward?r.after:r.before;
  const record=state=>canon({format:"rule-upgrade-journal-v1",state,planDigest:d.digest,plan:p});
  const empty=canon({format:"rule-upgrade-journal-v1",state:"EMPTY"});
  const j=JSON.parse(io.read(p.journalId)),state=j.state;
  need(["EMPTY","APPLYING","APPLIED","ROLLING_BACK","ROLLED_BACK"].includes(state)&&canon(j)===(state==="EMPTY"?empty:record(state)),"UPGRADE_JOURNAL");
  const write=(k,v)=>{safe();io.write(k,v);need(io.read(k)===v,"UPGRADE_READBACK")};
  const check=phase=>{safe();for(const r of p.rules){const v=io.read(r.id);need(phase==="BEFORE"?v===before(r):phase==="AFTER"?v===after(r):v===before(r)||v===after(r),"UPGRADE_RULE_CHANGED")}};
  if(state===done){need(io.read(p.projectFileId)===final,"UPGRADE_PROJECT_CHANGED");check("AFTER");return {status:done,revision:p.baseRevision+(forward?1:2)}}
  need(state===begin||state===pending,"UPGRADE_STATE");
  const live=io.read(p.projectFileId);
  if(state===begin){need(live===source,"UPGRADE_PROJECT_CHANGED");check("BEFORE");write(p.journalId,record(pending))}
  else need([source,during,final].includes(live),"UPGRADE_PROJECT_CHANGED");
  need(io.read(p.journalId)===record(pending),"UPGRADE_JOURNAL_CHANGED");
  if(live===source){check("BEFORE");write(p.projectFileId,during)}
  if(live!==final){
   for(const r of p.rules){check("MIXED");need(io.read(p.projectFileId)===during&&io.read(p.journalId)===record(pending),"UPGRADE_MARKER_CHANGED");if(io.read(r.id)!==after(r))write(r.id,after(r))}
   check("AFTER");need(io.read(p.projectFileId)===during&&io.read(p.journalId)===record(pending),"UPGRADE_MARKER_CHANGED");write(p.projectFileId,final);
  }
  check("AFTER");need(io.read(p.projectFileId)===final&&io.read(p.journalId)===record(pending),"UPGRADE_MARKER_CHANGED");write(p.journalId,record(done));
  return {status:done,revision:p.baseRevision+(forward?1:2)};
 }finally{io.releaseLock()}
}
module.exports={RuleUpgradePlan,ExecuteRuleUpgrade};
