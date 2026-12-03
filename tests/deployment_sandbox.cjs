const fs=require('node:fs'),path=require('node:path');
const {ParseMemoryRegistry}=require('../service/planner.js');
const {InspectMemoryTables,MemoryDeploymentPreflight}=require('../service/preflight.js');
const {BuildAppsScriptPackage}=require('../service/build-apps-script.cjs');
const validate=new Function(fs.readFileSync(path.join(__dirname,'../service/apps-script/Adapter.gs'),'utf8')+'\nreturn ValidateMemoryServiceConfig;')();
function tests(parse,inspect,preflight,build,validate,config){
 const rows=[],ok=(x)=>{if(!x)throw Error("assertion")},clone=x=>JSON.parse(JSON.stringify(x));function t(name,fn){try{fn();rows.push({name,status:"PASS"})}catch(e){rows.push({name,status:"FAIL",error:e.message})}}
 const path="context/evidence.md",base="# Evidence\n| ID | Claim |\n|---|---|\n",f={id:"E",prefix:"EV",columns:["ID","Claim"],text:base},s={registryComplete:true,retiredIds:[],files:{[path]:f}},run=x=>inspect(x,parse);
 t("Empty table",()=>ok(run(s).status==="FORMAT_CHECKED"));
 t("Populated and retired IDs",()=>{const a=clone(s);a.files[path].text+="| EV-001 | claim |\n";a.retiredIds=["EV-002"];ok(run(a).activeIds===1&&run(a).retiredIds===1)});
 t("Legacy placeholder read-only",()=>{const a=clone(s);a.files[path].text+="| — | — |\n";const before=JSON.stringify(a);ok(run(a).files[0].status==="LEGACY_EMPTY_PLACEHOLDER"&&JSON.stringify(a)===before)});
 t("Mixed real row and placeholder",()=>{const a=clone(s);a.files[path].text+="| — | — |\n| EV-001 | real |\n";ok(run(a).files[0].status==="INCOMPATIBLE")});
 t("Partial placeholder",()=>{const a=clone(s);a.files[path].text+="| — | claim |\n";ok(run(a).files[0].status==="INCOMPATIBLE")});
 t("Multiple tables and pipe",()=>{for(const text of [base+"\n| Other | Col |\n",base+"| EV-001 | a\\|b |\n"]){const a=clone(s);a.files[path].text=text;ok(run(a).status==="BLOCKED")}});
 t("Non-ID header",()=>{const a=clone(s);a.files[path].columns=["Date","Claim"];a.files[path].text=base.replace("| ID |","| Date |");ok(run(a).status==="BLOCKED")});
 t("Cross-table prefix alias",()=>{const a=clone(s);a.files["context/findings.md"]={...f,id:"F"};ok(run(a).registryStatus==="TABLE_SCHEMA")});
 t("Numeric ID alias",()=>{const a=clone(s);a.files[path].text+="| EV-01 | real |\n";a.retiredIds=["EV-001"];ok(run(a).registryStatus==="NUMERIC_ID_ALIAS")});
 t("Incomplete registry",()=>ok(run({...s,registryComplete:false}).status==="BLOCKED"));
 function fixture(){const c={enabled:false,isolationVerified:false,projectId:"P",projectFileId:"P",journalFileId:"J",contextFolderId:"CTX",receiptFolderId:"RC",approvalFolderId:"APP",targets:{[path]:"E"},catalog:{enabled:true,workspaceId:"W",folders:{mr:"MR",receipt:"RC",conflict:"CF",branches:"BR"}},batch:{enabled:true,registryFileId:"REG",approvalFiles:{}}};const data={P:"- project_id: P\n- status: INITIALIZED\n- memory_protocol: branch-v1\n- merge_mode: SUBMIT_ONLY\n- revision: 1\n- sync_state: CLEAN\n- last_batch_id: None\n",J:"# Service merge journal v1\n{\"state\":\"IDLE\"}\n",E:base};return {c,data,io:{verifyFolders(){},readMain:id=>data[id],readRegistry:()=>({projectId:"P",registryComplete:true,retiredIds:[],files:{[path]:{id:"E",prefix:"EV",columns:["ID","Claim"]}}}),scan(){throw Error("unexpected")}}}}
 const check=x=>preflight(x.c,x.io,validate,run);
 t("Disabled candidate no mutation",()=>{const x=fixture(),before=JSON.stringify({c:x.c,data:x.data}),r=check(x);ok(r.status==="DISPOSABLE_VALIDATION_REQUIRED"&&!r.productionReady&&!r.aclVerified&&!r.changed&&JSON.stringify({c:x.c,data:x.data})===before)});
 t("Role alias",()=>{const x=fixture();x.c.journalFileId="P";ok(check(x).status==="BLOCKED")});
 t("Pending journal",()=>{const x=fixture();x.data.J=x.data.J.replace("IDLE","PENDING");ok(check(x).status==="BLOCKED")});
 t("Legacy journal",()=>{const x=fixture();x.data.J="# old\n";ok(check(x).checks.some(c=>c.reason==="LEGACY_JOURNAL_MIGRATION_REQUIRED"))});
 t("Mixed Main",()=>{const x=fixture();x.data.P=x.data.P.replace("CLEAN","IN_PROGRESS");ok(check(x).status==="BLOCKED")});
 t("Folder scope failure",()=>{const x=fixture();x.io.verifyFolders=()=>{throw Error("bad")};ok(check(x).status==="BLOCKED")});
 t("Live catalog failed",()=>{const x=fixture();x.data.P=x.data.P.replace("SUBMIT_ONLY","ENFORCED_SERVICE");ok(check(x).status==="BLOCKED")});
 const names=["core.js","planner.js","orchestrator.js","catalog.js","batch.js","review.js","auto_merge.js","provider.js","smart_batch.js","preflight.js","apps-script/Adapter.gs"],sources=Object.fromEntries(names.map(n=>[n,"// "+n+"\n"]));
 t("Base package no external scope",()=>{const r=build(sources,config);ok(JSON.parse(r["appsscript.json"]).oauthScopes.length===1&&JSON.parse(r["config.example.json"]).enabled===false)});
 t("Opt-in API scope",()=>{const m=JSON.parse(build(sources,config,true)["appsscript.json"]);ok(m.oauthScopes.length===2&&m.urlFetchWhitelist.length===3&&!m.webapp&&!m.executionApi)});
 t("Missing source refused",()=>{const a={...sources};delete a["core.js"];let e;try{build(a,config)}catch(x){e=x}ok(e?.message==="PACKAGE_SOURCE_MISSING")});
 t("Enabled config refused",()=>{let e;try{build(sources,{...config,enabled:true})}catch(x){e=x}ok(e?.message==="PACKAGE_CONFIG_NOT_DISABLED")});
 return {passed:rows.filter(x=>x.status==="PASS").length,failed:rows.filter(x=>x.status==="FAIL").length,tests:rows};
}
const r=tests(ParseMemoryRegistry,InspectMemoryTables,MemoryDeploymentPreflight,BuildAppsScriptPackage,validate,require('../service/config.example.json'));console.log(JSON.stringify(r,null,2));if(r.failed)process.exitCode=1;
