function ScopedMigrationStore(api,scope){
 "use strict";
 const need=(v,e)=>{if(!v)throw Error(e)},id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,128}$/.test(x)&&x!=="REPLACE";
 need(scope&&id(scope.projectId)&&id(scope.workspaceId)&&id(scope.privateFolderId)&&id(scope.projectFileId)&&id(scope.syncJournalId)&&id(scope.migrationJournalId)&&Array.isArray(scope.files)&&scope.files.length>0&&scope.files.length<=50,"MIGRATION_SCOPE");
 const roles=new Set(),add=k=>{need(id(k)&&!roles.has(k),"MIGRATION_SCOPE_ALIAS");roles.add(k)};
 [scope.workspaceId,scope.privateFolderId,scope.projectFileId,scope.syncJournalId,scope.migrationJournalId].forEach(add);
 const folder=scope.contextFolderId;add(folder);
 const paths=new Set(),map=new Map([[scope.projectFileId,{parent:folder,name:"project.md",write:true}],[scope.syncJournalId,{parent:folder,name:"sync-journal.md",write:false}],[scope.migrationJournalId,{parent:scope.privateFolderId,name:"migration-"+scope.migrationId+".json",write:true}]]);
 need(id(scope.migrationId),"MIGRATION_ID");
 for(const f of scope.files){need(f&&/^context\/[a-z0-9][a-z0-9_-]*\.md$/.test(f.path)&&!["context/project.md","context/sync-journal.md","context/memory.md","context/schema.md"].includes(f.path)&&!paths.has(f.path),"MIGRATION_PATH");paths.add(f.path);add(f.id);map.set(f.id,{parent:folder,name:f.path.slice(8),write:true});}
 function checkFolder(k,parent){const v=api.folder(k);need(v&&v.id===k&&v.trashed===false&&Array.isArray(v.parents)&&v.parents.length===1&&v.parents[0]===parent,"MIGRATION_FOLDER_SCOPE")}
 let held=false;
 function maintenance(){return held&&api.maintenanceVerified(scope.projectId,scope.migrationId)===true;}
 function checked(k){need(held&&map.has(k),"MIGRATION_READ_SCOPE");checkFolder(folder,scope.workspaceId);checkFolder(scope.privateFolderId,scope.workspaceId);const role=map.get(k),f=api.file(k);need(f&&f.id===k&&f.name===role.name&&f.trashed===false&&Array.isArray(f.parents)&&f.parents.length===1&&f.parents[0]===role.parent&&["text/plain","text/markdown","application/json","application/octet-stream"].includes(f.mime)&&typeof f.text==="string"&&f.text.length<=1000000,"MIGRATION_FILE_SCOPE");return f;}
 return {tryLock(){if(held||!api.tryLock())return false;held=true;return true},releaseLock(){if(held){held=false;api.releaseLock()}},maintenanceVerified:maintenance,digest:v=>api.digest(v),read:k=>checked(k).text,write(k,v){need(maintenance()&&map.get(k)?.write===true&&typeof v==="string"&&v.length<=1000000,"MIGRATION_WRITE_SCOPE");checked(k);api.writeText(k,v);need(checked(k).text===v,"MIGRATION_ADAPTER_READBACK")}};
}
function PreviewInstalledRuleUpgrade(input,digest){
 const need=(v,e)=>{if(!v)throw Error(e)},id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,128}$/.test(x),sha=x=>typeof x==="string"&&/^[0-9a-f]{40}$/.test(x),ver=x=>typeof x==="string"&&/^\d+\.\d+\.\d+$/.test(x);
 const canon=x=>JSON.stringify((function sort(v){return Array.isArray(v)?v.map(sort):v&&typeof v==="object"?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sort(v[k])])):v})(x));
 need(input&&id(input.projectId)&&input.ownerManifestVerified===true&&input.pendingMRCensusComplete===true&&input.pendingMRCount===0&&typeof input.projectText==="string"&&ver(input.fromVersion)&&ver(input.toVersion)&&sha(input.fromCommit)&&sha(input.toCommit)&&input.fromCommit!==input.toCommit&&Array.isArray(input.rules)&&input.rules.length>0&&input.rules.length<=20,"UPGRADE_INPUT");
 const a=input.fromVersion.split(".").map(Number),b=input.toVersion.split(".").map(Number);
 need(a.concat(b).every(Number.isSafeInteger)&&a[0]===b[0]&&a[1]===b[1]&&b[2]>a[2],"UPGRADE_PATCH_ONLY");
 const field=k=>{const m=input.projectText.split("\n").filter(l=>l.startsWith("- "+k+": "));need(m.length===1,"UPGRADE_PROJECT_FIELD");return m[0].slice(k.length+4)};
 need(field("project_id")===input.projectId&&field("status")==="INITIALIZED"&&field("memory_protocol")==="branch-v1"&&field("merge_mode")==="SUBMIT_ONLY"&&field("sync_state")==="CLEAN"&&field("template_version")===input.fromVersion&&field("template_commit")===input.fromCommit,"UPGRADE_PROJECT_STATE");
 const paths=new Set(),ids=new Set(),changes=[],blocked=[];
 const allowed=new Set(["AGENTS.md","START.md","BOOTSTRAP.md","BRANCH.md","MERGE.md","SYNC.md","QUEUE.md","ARCHIVE.md","SERVICE.md","MIGRATION.md","VALIDATION.md","CHATGPT.md","CLAUDE.md","GEMINI.md",".github/copilot-instructions.md","DOMAIN.md"]);
 for(const r of input.rules){
  need(r&&allowed.has(r.path)&&id(r.id)&&!paths.has(r.path)&&!ids.has(r.id)&&[r.installed,r.from,r.to].every(x=>typeof x==="string"&&x.length<=100000&&x.length>0),"UPGRADE_RULE_SCOPE");paths.add(r.path);ids.add(r.id);
  if(r.installed!==r.from){blocked.push({path:r.path,reason:"CUSTOM_OR_STALE_RULE"});continue;}
  if(r.from!==r.to)changes.push({path:r.path,id:r.id,beforeDigest:digest(r.from),afterDigest:digest(r.to)});
 }
 const report={status:blocked.length?"BLOCKED":"REVIEW_REQUIRED",projectId:input.projectId,fromVersion:input.fromVersion,toVersion:input.toVersion,fromCommit:input.fromCommit,toCommit:input.toCommit,projectDigest:digest(input.projectText),changes,blocked,manifestDigest:digest(canon(input)),writeAuthorized:false,versionChanged:false};
 return report;
}
if(typeof module!=='undefined')module.exports={ScopedMigrationStore,PreviewInstalledRuleUpgrade};
