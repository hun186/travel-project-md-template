const {createHash}=require('node:crypto');
const api=require('../service/workspace_upgrade.js'),engine=require('../service/rule_upgrade.js');
function tests(api,engine,digest){
 const rows=[],ok=(v,m="assertion")=>{if(!v)throw Error(m)};function t(name,fn){try{fn();rows.push({name,status:"PASS"})}catch(e){rows.push({name,status:"FAIL",error:e.message})}}function deny(fn,code){let e;try{fn()}catch(x){e=x}ok(e&&e.message===code,"expected "+code+" got "+e?.message)}
 function fixture(){
  const names=[".github/copilot-instructions.md","AGENTS.md","ARCHIVE.md","BOOTSTRAP.md","BRANCH.md","CHATGPT.md","CLAUDE.md","GEMINI.md","MERGE.md","MIGRATION.md","QUEUE.md","SERVICE.md","START.md","SYNC.md","VALIDATION.md","DOMAIN.md"];
  const project="- project_id: P\n- status: INITIALIZED\n- memory_protocol: branch-v1\n- merge_mode: SUBMIT_ONLY\n- sync_state: CLEAN\n- revision: 15\n- template_version: 0.2.16\n- template_commit: "+"a".repeat(40)+"\n- last_updated: old\n";
  const files=[...names.map(path=>({path,text:"old "+path})),{path:"context/project.md",text:"- template_version: 0.2.16\n"},{path:"context/memory.md",text:"empty"},{path:"context/sync-journal.md",text:"empty"},{path:"branches/README.md",text:"branch rule"}];
  const old=api.BuildRuleManifest("research","a".repeat(40),files,digest),next=api.BuildRuleManifest("research","b".repeat(40),files.map(f=>({...f,text:f.path==="AGENTS.md"?"new":f.path==="context/project.md"?f.text.replace("16","17"):f.text})),digest);
  const items=[],by={},dirs={"":"ROOT"};let n=0,locked=false,writes=0;
  function folder(path){if(dirs[path])return dirs[path];const parts=path.split("/"),name=parts.pop(),parentId=folder(parts.join("/")),id="D"+(++n);dirs[path]=id;items.push({id,name,parentId,kind:"folder",trashed:false});return id}
  function add(path,text){const parts=path.split("/"),name=parts.pop(),parentId=folder(parts.join("/")),id="F"+(++n),item={id,name,parentId,kind:"file",mime:"text/plain",trashed:false};items.push(item);by[id]={...item,text};return by[id]}
  for(const f of files)add(f.path,f.path==="context/project.md"?project:f.path==="context/memory.md"?"real research":f.path==="context/sync-journal.md"?"legacy clean":f.text);
  add("context/archive/older.md","historical");add("maintenance/upgrade-U.json",'{"format":"rule-upgrade-journal-v1","state":"EMPTY"}');
  const io={digest,listPage(parent,token){const a=items.filter(x=>x.parentId===parent),start=token?Number(token):0,end=Math.min(a.length,start+3);return {items:a.slice(start,end),complete:end===a.length,next:end===a.length?null:String(end)}},readFile:id=>by[id],writeText(id,v){ok(locked);by[id].text=v;writes++},maintenanceVerified:()=>true,tryLock(){if(locked)return false;locked=true;return true},releaseLock(){locked=false}};
  const req={ownerManifestVerified:true,maintenanceVerified:true,projectId:"P",upgradeId:"U",journalPath:"maintenance/upgrade-U.json",timestamp:"2026-12-03T00:00:00Z"};
  const scan=()=>api.ScanUpgradeWorkspace(io,"ROOT",digest),assemble=()=>api.AssembleWorkspaceUpgrade(old,next,scan(),req,digest);
  return {old,next,io,items,by,dirs,add,req,scan,assemble,get writes(){return writes}};
 }
 t("Pinned manifests sorted and version extracted",()=>{const x=fixture();ok(x.old.version==="0.2.16"&&x.next.version==="0.2.17")});
 t("Duplicate manifest path refused",()=>{const x=fixture();deny(()=>api.BuildRuleManifest("research",x.old.commit,[...x.old.entries,x.old.entries[0]],digest),"MANIFEST_FILE")});
 t("Recursive multi-page census includes historical context",()=>{const x=fixture();ok(x.scan().files.some(f=>f.path==="context/archive/older.md")&&x.scan().complete)});
 t("Partial page and repeated token rejected",()=>{const x=fixture();x.io.listPage=()=>({items:[],complete:false,next:"same"});deny(()=>x.scan(),"CENSUS_PARTIAL")});
 t("Duplicate names or identity rejected",()=>{const x=fixture();x.add("AGENTS.md","duplicate");deny(()=>x.scan(),"CENSUS_IDENTITY")});
 t("Moved file metadata rejected",()=>{const x=fixture();const f=Object.values(x.by)[0];f.parentId="other";deny(()=>x.scan(),"CENSUS_READ_SCOPE")});
 t("Unsupported binary file blocks rather than omits",()=>{const x=fixture();x.add("context/image.md","data");x.items.at(-1).mime="image/png";deny(()=>x.scan(),"CENSUS_UNSUPPORTED_FILE")});
 t("Unknown branch draft blocks upgrade",()=>{const x=fixture();x.add("branches/draft/bundle.md","pending");ok(x.assemble().status==="BLOCKED")});
 t("Unknown receipt history blocks conservative upgrade",()=>{const x=fixture();x.add("merge-history/receipt.md","history");ok(x.assemble().status==="BLOCKED")});
 t("Changed non-rule template blocks",()=>{const x=fixture();x.next.entries.find(e=>e.path==="context/memory.md").text="new template";ok(x.assemble().status==="BLOCKED")});
 t("Missing template file blocks",()=>{const x=fixture();const i=x.items.findIndex(e=>e.name==="AGENTS.md");x.items.splice(i,1);ok(x.assemble().status==="BLOCKED")});
 t("Custom rule blocked by real engine",()=>{const x=fixture();Object.values(x.by).find(f=>f.name==="AGENTS.md").text="custom";const a=x.assemble();ok(engine.RuleUpgradePlan(a.input,digest).status==="BLOCKED")});
 t("Full assembled transaction and rollback with real engine",()=>{const x=fixture(),a=x.assemble(),p=engine.RuleUpgradePlan(a.input,digest),approval={format:"owner-rule-upgrade-approval-v1",approved:true,projectId:"P",upgradeId:"U",planDigest:p.digest};ok(a.input.guards.some(g=>g.path==="branches/README.md")&&a.input.guards.some(g=>g.path==="context/archive/older.md"));ok(api.GuardedWorkspaceUpgrade(x.io,a,approval,"APPLY",engine.ExecuteRuleUpgrade).status==="APPLIED");ok(api.GuardedWorkspaceUpgrade(x.io,a,{...approval,format:"owner-rule-rollback-approval-v1"},"ROLLBACK",engine.ExecuteRuleUpgrade).status==="ROLLED_BACK")});
 t("New file after preview stops transaction",()=>{const x=fixture(),a=x.assemble(),p=engine.RuleUpgradePlan(a.input,digest);x.add("context/new.md","new");deny(()=>api.GuardedWorkspaceUpgrade(x.io,a,{format:"owner-rule-upgrade-approval-v1",approved:true,projectId:"P",upgradeId:"U",planDigest:p.digest},"APPLY",engine.ExecuteRuleUpgrade),"WORKSPACE_LAYOUT_CHANGED");ok(x.writes===0)});
 t("Guarded static file change blocks actual engine",()=>{const x=fixture(),a=x.assemble(),p=engine.RuleUpgradePlan(a.input,digest);Object.values(x.by).find(f=>f.name==="README.md").text="modified";deny(()=>api.GuardedWorkspaceUpgrade(x.io,a,{format:"owner-rule-upgrade-approval-v1",approved:true,projectId:"P",upgradeId:"U",planDigest:p.digest},"APPLY",engine.ExecuteRuleUpgrade),"UPGRADE_DATA_CHANGED");ok(x.writes===0)});
 return {passed:rows.filter(r=>r.status==="PASS").length,failed:rows.filter(r=>r.status==="FAIL").length,tests:rows};
}
const r=tests(api,engine,v=>createHash('sha256').update(v,'utf8').digest('hex'));console.log(JSON.stringify(r,null,2));if(r.failed)process.exitCode=1;
