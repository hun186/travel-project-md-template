const {createHash}=require('node:crypto');
const {BuildFormatMigration,ExecuteFormatMigration}=require('../service/migration.js');
const {ParseMemoryRegistry}=require('../service/planner.js');
function runTests(build,exec,parse,digest){
 const ok=(v,m="assertion")=>{if(!v)throw Error(m)},clone=x=>JSON.parse(JSON.stringify(x)),rows=[];
 function t(name,fn){try{fn();rows.push({name,status:"PASS"})}catch(e){rows.push({name,status:"FAIL",error:e.message})}}
 function deny(fn,code){let e;try{fn()}catch(x){e=x}ok(e&&(!code||e.message===code),"expected "+code+" got "+e?.message)}
 const empty="# E\n| ID | Claim |\n|---|---|\n| — | — |\n",real="# Findings\n| ID | Claim |\n|---|---|\n| FND-001 | keep |\n";
 function fresh(){
  const x={projectId:"P",migrationId:"M1",projectFileId:"P",syncJournalId:"S",migrationJournalId:"J",projectText:"# Project\n- project_id: P\n- status: INITIALIZED\n- memory_protocol: branch-v1\n- merge_mode: SUBMIT_ONLY\n- sync_state: CLEAN\n- revision: 15\n- last_batch_id: old\n- last_updated: old\n",syncJournalText:"# Legacy journal\nCLEAN\n",registryComplete:true,legacyJournalVerifiedClean:true,retiredIds:["EV-007"],timestamp:"2026-12-03T00:00:00Z",files:{"context/evidence.md":{id:"E",prefix:"EV",columns:["ID","Claim"],text:empty},"context/findings.md":{id:"F",prefix:"FND",columns:["ID","Claim"],text:real}}};
  const draft=build(x,parse,digest),approved={format:"owner-format-migration-approval-v1",approved:true,projectId:"P",migrationId:"M1",planDigest:draft.digest},files={P:x.projectText,S:x.syncJournalText,J:'{"format":"memory-format-migration-journal-v1","state":"EMPTY"}',E:empty,F:real};
  let locked=false,writes=0,fail=0,after=true,maintenance=true;
  const io={digest,tryLock(){if(locked)return false;locked=true;return true},releaseLock(){locked=false},maintenanceVerified:()=>maintenance,read:k=>files[k],write(k,v){ok(locked);writes++;if(writes===fail&&!after)throw Error("LOST");files[k]=v;if(writes===fail&&after)throw Error("LOST")}};
  return {x,draft,approved,files,io,run:(a="APPLY")=>exec(io,x,a==="ROLLBACK"?{...approved,format:"owner-format-migration-rollback-v1"}:approved,a,parse),get writes(){return writes},fault(n,post){fail=n;after=post},set maintenance(v){maintenance=v}};
 }
 t("Dry run preserves original bytes and formal IDs",()=>{const a=fresh();ok(a.draft.changes.length===1&&a.draft.plan.activeIds.join()==="FND-001"&&a.draft.plan.retiredIds.join()==="EV-007"&&a.draft.plan.backup.length===2&&a.writes===0)});
 t("No change produces no write",()=>{const a=fresh();a.x.files["context/evidence.md"].text=empty.replace("| — | — |\n","");const d=build(a.x,parse,digest);ok(d.status==="NO_CHANGE");a.approved.planDigest=d.digest;ok(a.run().status==="NO_CHANGE"&&a.writes===0)});
 t("Mixed real data and placeholder refused",()=>{const a=fresh();a.x.files["context/evidence.md"].text+="| EV-001 | claim |\n";deny(()=>build(a.x,parse,digest),"NOT_EMPTY_PLACEHOLDER:context/evidence.md")});
 t("Partial placeholder refused",()=>{const a=fresh();a.x.files["context/evidence.md"].text=empty.replace("| — | — |","| — | claim |");deny(()=>build(a.x,parse,digest),"NOT_EMPTY_PLACEHOLDER:context/evidence.md")});
 t("Service mode refused",()=>{const a=fresh();a.x.projectText=a.x.projectText.replace("SUBMIT_ONLY","ENFORCED_SERVICE");deny(()=>build(a.x,parse,digest),"MIGRATION_PROJECT_STATE")});
 t("Pending project refused",()=>{const a=fresh();a.x.projectText=a.x.projectText.replace("CLEAN","IN_PROGRESS");deny(()=>build(a.x,parse,digest),"MIGRATION_PROJECT_STATE")});
 t("Service journal refused",()=>{const a=fresh();a.x.syncJournalText="# Service merge journal v1\n{}";deny(()=>build(a.x,parse,digest),"SERVICE_JOURNAL_UNSUPPORTED")});
 t("Incomplete registry refused",()=>{const a=fresh();a.x.registryComplete=false;deny(()=>build(a.x,parse,digest),"MIGRATION_INPUT")});
 t("Unverified legacy journal refused",()=>{const a=fresh();a.x.legacyJournalVerifiedClean=false;deny(()=>build(a.x,parse,digest),"MIGRATION_INPUT")});
 t("File ID alias refused",()=>{const a=fresh();a.x.files["context/findings.md"].id="E";deny(()=>build(a.x,parse,digest),"MIGRATION_FILE")});
 t("Numeric alias refused",()=>{const a=fresh();a.x.retiredIds.push("FND-01");deny(()=>build(a.x,parse,digest),"NUMERIC_ID_ALIAS")});
 t("Owner approval and maintenance required",()=>{const a=fresh();a.approved.approved=false;deny(()=>a.run(),"MIGRATION_APPROVAL");a.maintenance=false;deny(()=>a.run(),"MAINTENANCE_REQUIRED");ok(a.writes===0)});
 t("Apply and rollback retain IDs and monotonically increase revision",()=>{const a=fresh();ok(a.run().status==="APPLIED"&&a.files.E===empty.replace("| — | — |\n","")&&a.files.F===real&&a.files.P.includes("revision: 16"));ok(a.run("ROLLBACK").status==="ROLLED_BACK"&&a.files.E===empty&&a.files.P.includes("revision: 17")&&a.files.S===a.x.syncJournalText)});
 t("Idempotent apply and rollback",()=>{const a=fresh();a.run();let n=a.writes;a.run();ok(n===a.writes);a.run("ROLLBACK");n=a.writes;a.run("ROLLBACK");ok(n===a.writes)});
 t("Changed target before apply refused",()=>{const a=fresh();a.files.E+="external\n";deny(()=>a.run(),"MIGRATION_TARGET_CHANGED");ok(a.writes===0)});
 t("Changed unrelated registered file blocks rollback",()=>{const a=fresh();a.run();a.files.F+="new data\n";let n=a.writes;deny(()=>a.run("ROLLBACK"),"MIGRATION_TARGET_CHANGED");ok(n===a.writes)});
 t("New revision blocks rollback",()=>{const a=fresh();a.run();a.files.P=a.files.P.replace("revision: 16","revision: 17");deny(()=>a.run("ROLLBACK"),"MIGRATION_PROJECT_CHANGED")});
 t("Sync journal change blocked",()=>{const a=fresh();a.files.S+="changed";deny(()=>a.run(),"SYNC_JOURNAL_CHANGED");ok(a.writes===0)});
 t("Tampered journal plan refused",()=>{const a=fresh();a.run();const j=JSON.parse(a.files.J);j.plan.targets[0].after="bad";a.files.J=JSON.stringify(j);deny(()=>a.run(),"MIGRATION_JOURNAL")});
 let faults=0;
 for(const action of ["APPLY","ROLLBACK"])for(const post of [false,true])for(let n=1;n<=5;n++)t(action+" fault "+n+" "+(post?"after":"before"),()=>{const a=fresh();if(action==="ROLLBACK")a.run();a.fault(a.writes+n,post);deny(()=>a.run(action),"LOST");a.fault(0,false);ok(a.run(action).status===(action==="APPLY"?"APPLIED":"ROLLED_BACK"));ok(a.files.E===(action==="APPLY"?empty.replace("| — | — |\n",""):empty));faults++});
 return {passed:rows.filter(x=>x.status==="PASS").length,failed:rows.filter(x=>x.status==="FAIL").length,faults,tests:rows};
}
const r=runTests(BuildFormatMigration,ExecuteFormatMigration,ParseMemoryRegistry,v=>createHash('sha256').update(v,'utf8').digest('hex'));console.log(JSON.stringify(r,null,2));if(r.failed)process.exitCode=1;
