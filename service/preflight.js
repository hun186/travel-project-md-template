function InspectMemoryTables(s,parse){
 const r={status:"FORMAT_CHECKED",files:[],registryStatus:"UNVERIFIED",activeIds:0,retiredIds:0};
 if(!s||!s.files||Array.isArray(s.files)||typeof s.files!=="object"||!Array.isArray(s.retiredIds)||s.registryComplete!==true||Object.keys(s.files).length<1||Object.keys(s.files).length>100){r.status="BLOCKED";return r;}
 for(const [path,f] of Object.entries(s.files)){
  try{const x=parse({files:{[path]:f},retiredIds:s.retiredIds});r.files.push({path,status:"COMPATIBLE",rows:x.locations.size});}
  catch(e){
   let status="INCOMPATIBLE";
   if(e.message==="TABLE_ROW"&&typeof f?.text==="string"&&Array.isArray(f.columns)){
    const lines=f.text.split("\n"),row=l=>l.startsWith("|")&&l.endsWith("|")?l.slice(1,-1).split("|").map(x=>x.trim()):null;
    const found=lines.map((l,i)=>({i,c:row(l)})).filter(x=>x.c?.length===f.columns.length&&x.c.every(v=>v==="—"));
    if(found.length===1){const i=found[0].i,h=row(lines[i-2]||""),sep=row(lines[i-1]||"");
     if(JSON.stringify(h)===JSON.stringify(f.columns)&&sep?.length===h.length&&sep.every(v=>/^:?-{3,}:?$/.test(v))&&!(lines[i+1]||"").startsWith("|")){
      try{parse({files:{[path]:{...f,text:lines.filter((_,n)=>n!==i).join("\n")}},retiredIds:s.retiredIds});status="LEGACY_EMPTY_PLACEHOLDER";}catch{}
     }
    }
   }
   r.files.push({path,status,reason:e.message});
  }
 }
 if(r.files.some(x=>x.status!=="COMPATIBLE")){r.status="BLOCKED";return r;}
 try{const x=parse(s),ids=new Set();for(const id of x.reserved){const m=/^([A-Z][A-Z0-9_]*)-(\d+)$/.exec(id),n=Number(m?.[2]);if(!m||!Number.isSafeInteger(n)||n<1||ids.has(m[1]+"-"+n))throw Error("NUMERIC_ID_ALIAS");ids.add(m[1]+"-"+n);}r.registryStatus="FORMAT_COMPATIBLE";r.activeIds=x.locations.size;r.retiredIds=s.retiredIds.length;}catch(e){r.status="BLOCKED";r.registryStatus=e.message;}
 return r;
}
function MemoryDeploymentPreflight(c,io,validate,inspect){
 const checks=[],add=(name,status,reason)=>checks.push({name,status,...(reason?{reason}:{})});
 const done=()=>({status:checks.some(x=>x.status==="BLOCKED")?"BLOCKED":"DISPOSABLE_VALIDATION_REQUIRED",checks,productionReady:false,aclVerified:false,changed:false});
 try{validate({...c,enabled:true,isolationVerified:true});add("CONFIG_SHAPE","PASS");}catch(e){add("CONFIG_SHAPE","BLOCKED",e.message);return done();}
 let project,journal,mode;
 try{io.verifyFolders(c);project=io.readMain(c.projectFileId);journal=io.readMain(c.journalFileId);for(const id of Object.values(c.targets))io.readMain(id);add("SCOPED_READS","PASS");}catch{add("SCOPED_READS","BLOCKED","FILE_OR_FOLDER_SCOPE");return done();}
 const field=k=>{const a=project.split("\n").filter(l=>l.startsWith("- "+k+": "));if(a.length!==1)throw Error("PROJECT_FIELD");return a[0].slice(k.length+4);};
 try{mode=field("merge_mode");if(field("project_id")!==c.projectId||field("status")!=="INITIALIZED"||field("memory_protocol")!=="branch-v1"||field("sync_state")!=="CLEAN"||!["SUBMIT_ONLY","ENFORCED_SERVICE"].includes(mode)||!/^(0|[1-9]\d*)$/.test(field("revision"))||!Number.isSafeInteger(Number(field("revision"))))throw Error("PROJECT_STATE");add("PROJECT_STATE","PASS");}catch(e){add("PROJECT_STATE","BLOCKED",e.message);return done();}
 try{const h="# Service merge journal v1\n";if(!journal.startsWith(h))throw Error("LEGACY_JOURNAL_MIGRATION_REQUIRED");const j=JSON.parse(journal.slice(h.length));if(!["IDLE","COMPLETED"].includes(j.state))throw Error("JOURNAL_RECOVERY_REQUIRED");if(j.state==="COMPLETED"&&(!c.catalog?.enabled||mode!=="ENFORCED_SERVICE"))throw Error("COMPLETED_JOURNAL_RECEIPT_CHECK_REQUIRED");add("JOURNAL","PASS");}catch(e){add("JOURNAL","BLOCKED",e.message);}
 try{if(c.batch?.enabled!==true)throw Error("REGISTRY_NOT_CONFIGURED");const r=io.readRegistry(c.batch.registryFileId);if(r.projectId!==c.projectId||r.registryComplete!==true||!r.files||!Array.isArray(r.retiredIds))throw Error("REGISTRY_UNVERIFIED");const files={};for(const [path,m] of Object.entries(r.files)){if(!m||!Object.prototype.hasOwnProperty.call(c.targets,path)||c.targets[path]!==m.id)throw Error("REGISTRY_TARGET_SCOPE");files[path]={id:m.id,prefix:m.prefix,columns:m.columns,text:io.readMain(m.id)};}const result=inspect({registryComplete:true,files,retiredIds:r.retiredIds});checks.push({name:"STRUCTURED_FORMAT",status:result.status==="FORMAT_CHECKED"?"PASS":"BLOCKED",details:result});}catch(e){add("STRUCTURED_FORMAT","BLOCKED",e.message);}
 if(mode==="ENFORCED_SERVICE"&&c.catalog?.enabled===true){try{const r=io.scan();if(r.catalog.complete!==true||r.catalog.stable!==true||r.projectText!==project)throw Error("CATALOG_UNVERIFIED");add("CATALOG","PASS");}catch(e){add("CATALOG","BLOCKED",e.message);}}else add("CATALOG","NOT_VERIFIED","SERVICE_MODE_REQUIRED_FOR_SCAN");
 try{if(io.readMain(c.projectFileId)!==project||io.readMain(c.journalFileId)!==journal)throw Error();add("MARKER_READBACK","PASS");}catch{add("MARKER_READBACK","BLOCKED","MARKERS_CHANGED");}
 add("LIVE_ACL_AND_RUNTIME","NOT_VERIFIED","SEPARATE_IDENTITY_TEST_REQUIRED");return done();
}
if(typeof module!=='undefined')module.exports={InspectMemoryTables,MemoryDeploymentPreflight};
