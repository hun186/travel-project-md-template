const {createHash}=require('node:crypto');
const {ScopedMigrationStore,PreviewInstalledRuleUpgrade}=require('../service/migration_adapter.js');
const {BuildFormatMigration,ExecuteFormatMigration}=require('../service/migration.js');
const {ParseMemoryRegistry}=require('../service/planner.js');
function adapterTests(Store,preview,build,exec,parse,digest){
 const ok=(v,m="assertion")=>{if(!v)throw Error(m)},rows=[];function t(name,fn){try{fn();rows.push({name,status:"PASS"})}catch(e){rows.push({name,status:"FAIL",error:e.message})}}function deny(fn,code){let e;try{fn()}catch(x){e=x}ok(e&&e.message===code,"expected "+code+" got "+e?.message)}
 const p="# Project\n- project_id: P\n- status: INITIALIZED\n- memory_protocol: branch-v1\n- merge_mode: SUBMIT_ONLY\n- sync_state: CLEAN\n- revision: 15\n- last_batch_id: old\n- last_updated: old\n- template_version: 0.2.14\n- template_commit: "+"a".repeat(40)+"\n",empty="# E\n| ID | Claim |\n|---|---|\n| — | — |\n";
 function fixture(){
  const scope={projectId:"P",migrationId:"M",workspaceId:"W",privateFolderId:"PRIVATE",contextFolderId:"CTX",projectFileId:"P",syncJournalId:"S",migrationJournalId:"J",files:[{path:"context/evidence.md",id:"E"}]};
  const input={projectId:"P",migrationId:"M",projectFileId:"P",syncJournalId:"S",migrationJournalId:"J",projectText:p,syncJournalText:"# old clean\n",registryComplete:true,legacyJournalVerifiedClean:true,retiredIds:[],timestamp:"2026-12-03T00:00:00Z",files:{"context/evidence.md":{id:"E",prefix:"EV",columns:["ID","Claim"],text:empty}}};
  const files=Object.fromEntries([["P","project.md","CTX",p],["S","sync-journal.md","CTX",input.syncJournalText],["E","evidence.md","CTX",empty],["J","migration-M.json","PRIVATE",'{"format":"memory-format-migration-journal-v1","state":"EMPTY"}']].map(([id,name,parent,text])=>[id,{id,name,parents:[parent],trashed:false,mime:"text/plain",text}]));
  let locked=false,writes=0,maintenance=true;
  const api={digest,folder:k=>({id:k,parents:["W"],trashed:false}),file:k=>files[k],tryLock(){if(locked)return false;locked=true;return true},releaseLock(){locked=false},maintenanceVerified:()=>maintenance,writeText(k,v){ok(locked);files[k].text=v;writes++}};
  const io=Store(api,scope),d=build(input,parse,digest),approval={format:"owner-format-migration-approval-v1",approved:true,projectId:"P",migrationId:"M",planDigest:d.digest};
  return {scope,input,files,api,io,approval,run:(action="APPLY",a=approval)=>exec(io,input,a,action,parse),get writes(){return writes},set maintenance(v){maintenance=v}};
 }
 t("Actual transaction through scoped Drive-like adapter",()=>{const x=fixture();ok(x.run().status==="APPLIED");ok(x.run("ROLLBACK",{...x.approval,format:"owner-format-migration-rollback-v1"}).status==="ROLLED_BACK"&&x.files.E.text===empty)});
 t("Apply approval cannot authorize rollback",()=>{const x=fixture();x.run();const n=x.writes;deny(()=>x.run("ROLLBACK"),"MIGRATION_APPROVAL");ok(x.writes===n)});
 t("Rollback approval cannot authorize apply",()=>{const x=fixture();deny(()=>x.run("APPLY",{...x.approval,format:"owner-format-migration-rollback-v1"}),"MIGRATION_APPROVAL")});
 t("Approval bound to project and migration identity",()=>{const x=fixture();deny(()=>x.run("APPLY",{...x.approval,migrationId:"OTHER"}),"MIGRATION_APPROVAL")});
 t("Moved target refused",()=>{const x=fixture();x.files.E.parents=["other"];deny(()=>x.run(),"MIGRATION_FILE_SCOPE");ok(x.writes===0)});
 t("Renamed or trashed target refused",()=>{for(const patch of [{name:"other.md"},{trashed:true},{mime:"application/vnd.google-apps.document"}]){const x=fixture();Object.assign(x.files.E,patch);deny(()=>x.run(),"MIGRATION_FILE_SCOPE");ok(x.writes===0)}});
 t("Wrong journal parent refused",()=>{const x=fixture();x.files.J.parents=["CTX"];deny(()=>x.run(),"MIGRATION_FILE_SCOPE");ok(x.writes===0)});
 t("Out-of-scope ID and legacy journal writes refused",()=>{const x=fixture();x.io.tryLock();try{deny(()=>x.io.read("outside"),"MIGRATION_READ_SCOPE");deny(()=>x.io.write("S","bad"),"MIGRATION_WRITE_SCOPE")}finally{x.io.releaseLock()}});
 t("Maintenance lost blocks all writes",()=>{const x=fixture();x.maintenance=false;deny(()=>x.run(),"MAINTENANCE_REQUIRED");ok(x.writes===0)});
 t("Folder move and duplicate IDs rejected",()=>{const x=fixture();x.api.folder=k=>({id:k,parents:["other"],trashed:false});deny(()=>x.run(),"MIGRATION_FOLDER_SCOPE");const s={...x.scope,migrationJournalId:"E"};deny(()=>Store(x.api,s),"MIGRATION_SCOPE_ALIAS")});
 const v=()=>({projectId:"P",projectText:p,fromVersion:"0.2.14",toVersion:"0.2.15",fromCommit:"a".repeat(40),toCommit:"b".repeat(40),ownerManifestVerified:true,pendingMRCensusComplete:true,pendingMRCount:0,rules:[{path:"AGENTS.md",id:"A",installed:"old",from:"old",to:"new"}]});
 t("Patch preview is non-writing and exact",()=>{const x=v(),before=JSON.stringify(x),r=preview(x,digest);ok(r.status==="REVIEW_REQUIRED"&&r.changes.length===1&&!r.writeAuthorized&&!r.versionChanged&&JSON.stringify(x)===before)});
 t("Customized rule blocks preview",()=>{const x=v();x.rules[0].installed="custom";ok(preview(x,digest).status==="BLOCKED")});
 t("Pending or incomplete MR census blocks",()=>{for(const patch of [{pendingMRCount:1},{pendingMRCensusComplete:false}])deny(()=>preview({...v(),...patch},digest),"UPGRADE_INPUT")});
 t("Minor or downgrade forbidden",()=>{for(const toVersion of ["0.3.0","0.2.13"])deny(()=>preview({...v(),toVersion},digest),"UPGRADE_PATCH_ONLY")});
 t("Research data cannot be a rule target",()=>{const x=v();x.rules[0].path="context/evidence.md";deny(()=>preview(x,digest),"UPGRADE_RULE_SCOPE")});
 t("Installed version or commit mismatch denied",()=>{const x=v();x.fromCommit="c".repeat(40);deny(()=>preview(x,digest),"UPGRADE_PROJECT_STATE")});
 return {passed:rows.filter(x=>x.status==="PASS").length,failed:rows.filter(x=>x.status==="FAIL").length,tests:rows};
}
const r=adapterTests(ScopedMigrationStore,PreviewInstalledRuleUpgrade,BuildFormatMigration,ExecuteFormatMigration,ParseMemoryRegistry,v=>createHash('sha256').update(v,'utf8').digest('hex'));console.log(JSON.stringify(r,null,2));if(r.failed)process.exitCode=1;
