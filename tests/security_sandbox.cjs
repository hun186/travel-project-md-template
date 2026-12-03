const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const {MemoryMergeService}=require('../service/core.js');
const source=fs.readFileSync(path.join(__dirname,'../service/apps-script/Adapter.gs'),'utf8');
let raw;const a=new Function("PropertiesService",source+"\nreturn {config:ValidateMemoryServiceConfig,age:ValidateCachedReviewAge,manual:ValidateManualMemoryPlan,entry:serviceConfig_};")({getScriptProperties:()=>({getProperty:()=>raw})});
function runSecurityTests(api){
 const tests=[],ok=(v,m="assertion")=>{if(!v)throw Error(m)},clone=x=>JSON.parse(JSON.stringify(x));
 function t(name,fn){try{fn();tests.push({name,status:"PASS"})}catch(e){tests.push({name,status:"FAIL",error:e.message})}}
 function deny(fn,code){let e;try{fn()}catch(x){e=x}ok(e&&(!code||e.message===code),"expected "+code+" got "+e?.message)}
 function cfg(){return {enabled:true,isolationVerified:true,projectId:"P",projectFileId:"project",journalFileId:"journal",contextFolderId:"context",receiptFolderId:"receipts",approvalFolderId:"approval",domainFolderId:"domain",approvedPlanFileId:"plan",plannerInputFileId:"input",approvedProposalFileId:"proposal",targets:{"context/evidence.md":"E"},catalog:{enabled:true,workspaceId:"workspace",folders:{mr:"MR",receipt:"receipts",conflict:"CF",branches:"BR"}},batch:{enabled:true,registryFileId:"registry",approvalFiles:{A:"approval_A"}},review:{enabled:true,policyFileId:"RP",sourcesFileId:"RS",responseFileId:"RR"},autoMerge:{enabled:true,policyFileId:"AP",attestationFileId:"AT"},reviewProvider:{enabled:true,providerFileId:"provider",consentFileId:"consent"},smartBatch:{enabled:true,jobs:{A:{sourcesFileId:"S_A",consentFileId:"C_A",slotFileId:"slot_A",attestationFileId:"AT_A"}}}}}
 t("All distinct active role IDs accepted",()=>ok(api.config(cfg()).projectId==="P"));
 t("Main control file alias rejected",()=>{const c=cfg();c.journalFileId=c.projectFileId;deny(()=>api.config(c),"CONFIG_ROLE_ALIAS")});
 t("Main target aliases a control file",()=>{const c=cfg();c.targets["context/evidence.md"]="journal";deny(()=>api.config(c),"CONFIG_ROLE_ALIAS")});
 t("Target aliases another target",()=>{const c=cfg();c.targets["context/findings.md"]="E";deny(()=>api.config(c),"CONFIG_ROLE_ALIAS")});
 t("Control path cannot be an ordinary target",()=>{const c=cfg();c.targets["context/project.md"]="new";deny(()=>api.config(c),"CONFIG_TARGET_PATH")});
 t("Receipt root must match scanner",()=>{const c=cfg();c.catalog.folders.receipt="other";deny(()=>api.config(c),"CONFIG_RECEIPT_ROOT")});
 t("Private approval and writable slot cannot alias",()=>{const c=cfg();c.smartBatch.jobs.A.slotFileId="approval_A";deny(()=>api.config(c),"CONFIG_ROLE_ALIAS")});
 t("Policy and writable slot cannot alias",()=>{const c=cfg();c.smartBatch.jobs.A.slotFileId="AP";deny(()=>api.config(c),"CONFIG_ROLE_ALIAS")});
 t("Legacy manual plan and writable slot cannot alias",()=>{const c=cfg();c.smartBatch.jobs.A.slotFileId="plan";deny(()=>api.config(c),"CONFIG_ROLE_ALIAS")});
 t("Across jobs shared slot rejected",()=>{const c=cfg();c.smartBatch.jobs.B={sourcesFileId:"S_B",consentFileId:"C_B",slotFileId:"slot_A"};deny(()=>api.config(c),"CONFIG_ROLE_ALIAS")});
 t("Disabled optional sections do not require placeholder IDs",()=>{const c=cfg();for(const k of ["catalog","batch","review","autoMerge","reviewProvider","smartBatch"])c[k]={enabled:false};ok(api.config(c)===c)});
 t("Enabled unconfigured slot fails closed",()=>{const c=cfg();c.smartBatch.jobs.A.slotFileId="REPLACE";deny(()=>api.config(c),"CONFIG_ID_smart_slotFileId")});
 t("Enabled smart batch cannot bypass dependencies",()=>{const c=cfg();c.autoMerge.enabled=false;deny(()=>api.config(c),"CONFIG_SMART_DEP")});
 t("Manual plan refuses conditional audit metadata",()=>deny(()=>api.manual({authorization:{}}),"MANUAL_PLAN_AUTHORIZATION"));
 t("Manual plan with no conditional metadata remains available",()=>{const p={bundleId:"B"};ok(api.manual(p)===p)});
 const time=Date.parse("2026-12-03T01:00:00Z"),slot={state:"COMPLETE",reservedAt:time-120000,completedAt:time-60000},policy={maxReviewAgeSeconds:120},att={reviewedAt:"2026-12-03T00:59:30Z"};
 t("Actual completed review within age and attested afterward",()=>api.age(slot,policy,att,time));
 t("New attestation cannot refresh expired review cache",()=>deny(()=>api.age(slot,{maxReviewAgeSeconds:10},att,time),"SMART_CACHE_EXPIRED"));
 t("Attestation preceding completion rejected",()=>deny(()=>api.age(slot,policy,{reviewedAt:"2026-12-03T00:58:30Z"},time),"SMART_ATTESTATION_TIME"));
 t("Future or reversed completion timestamps rejected",()=>{deny(()=>api.age({...slot,completedAt:time+1},policy,att,time),"SMART_CACHE_TIME");deny(()=>api.age({...slot,reservedAt:time},policy,att,time),"SMART_CACHE_TIME")});
 t("Missing completion time rejected",()=>deny(()=>api.age({state:"COMPLETE"},policy,att,time),"SMART_CACHE_TIME"));
 const text="- project_id: P\n- status: INITIALIZED\n- memory_protocol: branch-v1\n- merge_mode: ENFORCED_SERVICE\n- revision: 15\n- sync_state: CLEAN\n- last_batch_id: old\n- last_updated: 2026-12-01T00:00:00Z\n";
 const a={kind:"CONDITIONAL_EVIDENCE_V1",policyId:"POL",policyDigest:"a".repeat(64),requestDigest:"b".repeat(64),responseDigest:"c".repeat(64),attestationDigest:"d".repeat(64)};
 function coreFixture(){const files={project:text,journal:"# Service merge journal v1\n{\"state\":\"IDLE\"}\n",E:"old",R:"# Reserved service receipt — not merged\n"};let locked=false,writes=0;const store={tryLock(){if(locked)return false;locked=true;return true},releaseLock(){locked=false},read:k=>files[k],write(k,v){ok(locked);files[k]=v;writes++},receiptSlot:()=>"R",digest:api.digest};return {store,files,get writes(){return writes},plan:{projectId:"P",bundleId:"B",mrId:"MR_B",baseRevision:15,timestamp:"2026-12-03T01:00:00Z",projectBefore:text,targets:[{path:"context/evidence.md",id:"E",before:"old",after:"new"}],mapping:{},authorization:a}}}
 t("Actual core cannot create fresh conditional journal without preflight",()=>{const x=coreFixture();deny(()=>api.core(x.store,cfg(),x.plan),"CONDITIONAL_PREFLIGHT_REQUIRED");ok(x.writes===0)});
 t("Failed conditional preflight writes nothing",()=>{const x=coreFixture();deny(()=>api.core(x.store,cfg(),x.plan,()=>{throw Error("REVOKED")}),"REVOKED");ok(x.writes===0)});
 t("Normal owner plan can still commit without conditional metadata",()=>{const x=coreFixture();delete x.plan.authorization;ok(api.core(x.store,cfg(),x.plan).status==="MERGED")});
 t("Service configuration checks actual adapter entry before use",()=>{const c=cfg();c.approvalFolderId=c.contextFolderId;deny(()=>api.configEntry(c),"CONFIG_ROLE_ALIAS")});
 return {passed:tests.filter(t=>t.status==="PASS").length,failed:tests.filter(t=>t.status==="FAIL").length,tests};
}
const r=runSecurityTests({...a,configEntry:c=>{raw=JSON.stringify(c);return a.entry()},core:MemoryMergeService,digest:x=>createHash('sha256').update(x,'utf8').digest('hex')});console.log(JSON.stringify(r,null,2));if(r.failed)process.exitCode=1;
