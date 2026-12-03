const {createHash}=require('node:crypto');
const {RuleUpgradePlan,ExecuteRuleUpgrade}=require('../service/rule_upgrade.js');
function tests(build,run,digest){
 const rows=[],ok=(v,m="assertion")=>{if(!v)throw Error(m)},clone=x=>JSON.parse(JSON.stringify(x));
 function t(name,fn){try{fn();rows.push({name,status:"PASS"})}catch(e){rows.push({name,status:"FAIL",error:e.message})}}
 function deny(fn,code){let e;try{fn()}catch(x){e=x}ok(e&&e.message===code,"expected "+code+" got "+e?.message)}
 function fresh(family="research"){
  const names=[".github/copilot-instructions.md","AGENTS.md","ARCHIVE.md","BOOTSTRAP.md","BRANCH.md","CHATGPT.md","CLAUDE.md","GEMINI.md","MERGE.md","MIGRATION.md","QUEUE.md","SERVICE.md","START.md","SYNC.md","VALIDATION.md"];if(family==="research")names.push("DOMAIN.md");
  const fromVersion=family==="research"?"0.2.15":"0.3.15",toVersion=fromVersion.replace(/15$/,"16"),fromCommit="a".repeat(40),toCommit="b".repeat(40);
  const projectText=`# Project\n- project_id: P\n- status: INITIALIZED\n- memory_protocol: branch-v1\n- merge_mode: SUBMIT_ONLY\n- sync_state: CLEAN\n- revision: 15\n- template_version: ${fromVersion}\n- template_commit: ${fromCommit}\n- last_updated: old\n- last_batch_id: prior\n`;
  const x={family,projectId:"P",upgradeId:"U",projectFileId:"P",journalId:"J",manifestsVerified:true,censusComplete:true,pendingCount:0,projectText,fromVersion,toVersion,fromCommit,toCommit,timestamp:"2026-12-03T00:00:00Z",rules:names.map((path,i)=>({path,id:"R"+i,from:"old "+path,installed:"old "+path,to:i<2?"new "+path:"old "+path})),guards:[{path:"context/memory.md",id:"M",text:"memory"},{path:"context/sync-journal.md",id:"S",text:"legacy journal"},{path:"context/evidence.md",id:"E",text:"EVD-001 evidence"}]};
  const d=build(x,digest),a={format:"owner-rule-upgrade-approval-v1",projectId:"P",upgradeId:"U",approved:true,planDigest:d.digest},rollback={...a,format:"owner-rule-rollback-approval-v1"};
  const data={P:projectText,J:'{"format":"rule-upgrade-journal-v1","state":"EMPTY"}',...Object.fromEntries(x.rules.map(r=>[r.id,r.installed])),...Object.fromEntries(x.guards.map(g=>[g.id,g.text]))};
  let locked=false,writes=0,fail=0,post=false,maint=true,pending=false;
  const io={digest,tryLock(){if(locked)return false;locked=true;return true},releaseLock(){locked=false},maintenanceVerified:()=>maint,pendingCensusEmpty:()=>!pending,read:k=>data[k],write(k,v){ok(locked);ok(k==="P"||k==="J"||x.rules.some(r=>r.id===k),"write outside rules");writes++;if(writes===fail&&!post)throw Error("LOST");data[k]=v;if(writes===fail&&post)throw Error("LOST")}};
  return {x,d,a,rollback,data,io,apply:()=>run(io,x,a,"APPLY"),undo:()=>run(io,x,rollback,"ROLLBACK"),get writes(){return writes},fault(n,p){fail=n;post=p},set pending(v){pending=v},set maint(v){maint=v}};
 }
 t("Research and travel require distinct complete rule sets",()=>{for(const family of ["research","travel"]){const f=fresh(family);ok(f.d.plan.rules.length===(family==="research"?16:15)&&f.d.changes.length===2)}});
 t("Dry run preserves all input bytes",()=>{const f=fresh(),old=JSON.stringify(f.x);build(f.x,digest);ok(old===JSON.stringify(f.x)&&f.writes===0)});
 t("Missing required file blocks",()=>{const f=fresh();f.x.rules.pop();ok(build(f.x,digest).status==="BLOCKED")});
 t("Addition and removal classified, not executed",()=>{const f=fresh();f.x.rules.push({path:"NEW.md"});f.x.rules[0].to=null;const r=build(f.x,digest);ok(r.status==="BLOCKED"&&r.blocked.length===2)});
 t("Custom rule blocked",()=>{const f=fresh();f.x.rules[0].installed="custom";ok(build(f.x,digest).blocked[0].reason==="CUSTOM_OR_STALE")});
 t("Duplicate file ID blocked",()=>{const f=fresh();f.x.rules[0].id=f.x.rules[1].id;deny(()=>build(f.x,digest),"UPGRADE_ID_ALIAS")});
 t("Incomplete or pending census blocked",()=>{const f=fresh();f.x.pendingCount=1;deny(()=>build(f.x,digest),"UPGRADE_INPUT")});
 t("Cross minor and downgrade denied",()=>{const f=fresh();f.x.toVersion="0.3.0";deny(()=>build(f.x,digest),"UPGRADE_PATCH_ONLY")});
 t("No research data write; version changes only after rules",()=>{const f=fresh(),original=f.io.write;f.io.write=(k,v)=>{if(k==="P"&&v.includes("template_version: "+f.x.toVersion))ok(f.x.rules.every(r=>f.data[r.id]===r.to));original(k,v)};ok(f.apply().status==="APPLIED"&&f.data.E==="EVD-001 evidence"&&f.data.P.includes("revision: 16")&&f.data.P.includes("last_batch_id: prior"))});
 t("Rollback restores rules/version and increases revision",()=>{const f=fresh();f.apply();ok(f.undo().status==="ROLLED_BACK"&&f.data.P.includes("template_version: "+f.x.fromVersion)&&f.data.P.includes("revision: 17")&&f.x.rules.every(r=>f.data[r.id]===r.from))});
 t("Apply approval cannot rollback",()=>{const f=fresh();f.apply();const n=f.writes;deny(()=>run(f.io,f.x,f.a,"ROLLBACK"),"UPGRADE_APPROVAL");ok(f.writes===n)});
 t("Changed research data prevents rollback",()=>{const f=fresh();f.apply();f.data.E+=" new";deny(()=>f.undo(),"UPGRADE_DATA_CHANGED")});
 t("Changed unchanged rule prevents apply",()=>{const f=fresh();f.data.R5="external";deny(()=>f.apply(),"UPGRADE_RULE_CHANGED");ok(f.writes===0)});
 t("Pending MR appears before execution",()=>{const f=fresh();f.pending=true;deny(()=>f.apply(),"UPGRADE_MAINTENANCE");ok(f.writes===0)});
 t("Changed project revision prevents rollback",()=>{const f=fresh();f.apply();f.data.P=f.data.P.replace("revision: 16","revision: 17");deny(()=>f.undo(),"UPGRADE_PROJECT_CHANGED")});
 t("Tampered journal refused",()=>{const f=fresh();f.apply();const j=JSON.parse(f.data.J);j.plan.toVersion="0.2.99";f.data.J=JSON.stringify(j);deny(()=>f.undo(),"UPGRADE_JOURNAL")});
 t("Idempotent apply and rollback",()=>{const f=fresh();f.apply();let n=f.writes;f.apply();ok(n===f.writes);f.undo();n=f.writes;f.undo();ok(n===f.writes)});
 let faults=0;for(const action of ["APPLY","ROLLBACK"])for(const post of [false,true])for(let n=1;n<=6;n++)t(action+" interruption "+n+" "+(post?"after":"before"),()=>{const f=fresh();if(action==="ROLLBACK")f.apply();const fn=action==="APPLY"?f.apply:f.undo;f.fault(f.writes+n,post);deny(fn,"LOST");f.fault(0,false);ok(fn().status===(action==="APPLY"?"APPLIED":"ROLLED_BACK"));faults++});
 return {passed:rows.filter(r=>r.status==="PASS").length,failed:rows.filter(r=>r.status==="FAIL").length,faults,tests:rows};
}
const r=tests(RuleUpgradePlan,ExecuteRuleUpgrade,v=>createHash('sha256').update(v,'utf8').digest('hex'));console.log(JSON.stringify(r,null,2));if(r.failed)process.exitCode=1;
