function BuildRuleManifest(family,commit,files,digest){
 const need=(v,e)=>{if(!v)throw Error(e)},pathOK=p=>typeof p==="string"&&/^(?:[A-Za-z0-9_.-]+\/)*[A-Za-z0-9_.-]+\.md$/.test(p)&&p.split("/").every(k=>k!=="."&&k!=="..");
 need(["research","travel"].includes(family)&&/^[0-9a-f]{40}$/.test(commit)&&Array.isArray(files)&&files.length>0&&files.length<=100,"MANIFEST_INPUT");
 const seen=new Set(),entries=[];let total=0;
 for(const f of files){need(f&&pathOK(f.path)&&!seen.has(f.path)&&typeof f.text==="string"&&f.text.length<=200000,"MANIFEST_FILE");seen.add(f.path);total+=f.text.length;need(total<=3000000,"MANIFEST_SIZE");entries.push({path:f.path,text:f.text,digest:digest(f.text)})}
 entries.sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);
 const project=entries.find(e=>e.path==="context/project.md"),v=project?.text.split("\n").filter(l=>l.startsWith("- template_version: "));
 need(v?.length===1&&/^\d+\.\d+\.\d+$/.test(v[0].slice(20)),"MANIFEST_VERSION");
 return {format:"template-manifest-v1",family,commit,version:v[0].slice(20),entries};
}
function ScanUpgradeWorkspace(io,root,digest){
 const need=(v,e)=>{if(!v)throw Error(e)},id=v=>typeof v==="string"&&/^[A-Za-z0-9_-]{1,128}$/.test(v);
 need(id(root),"CENSUS_ROOT");
 const seen=new Set([root]),files=[],folders=[],queue=[{id:root,path:"",depth:0}];let pages=0,total=0;
 while(queue.length){
  const parent=queue.shift(),tokens=new Set(),names=new Set();let token=null;
  do{
   need(++pages<=100,"CENSUS_PAGE_LIMIT");const p=io.listPage(parent.id,token);
   need(p&&Array.isArray(p.items)&&typeof p.complete==="boolean"&&(p.complete?p.next===null:typeof p.next==="string"&&p.next.length>0&&!tokens.has(p.next)),"CENSUS_PARTIAL");
   for(const item of p.items){
    need(item&&id(item.id)&&!seen.has(item.id)&&item.parentId===parent.id&&item.trashed===false&&typeof item.name==="string"&&/^[A-Za-z0-9_.-]+$/.test(item.name)&&![".",".."].includes(item.name)&&!names.has(item.name),"CENSUS_IDENTITY");
    seen.add(item.id);names.add(item.name);need(seen.size<=300,"CENSUS_LIMIT");const path=parent.path+item.name;
    if(item.kind==="folder"){need(parent.depth<6,"CENSUS_DEPTH");folders.push({path,id:item.id,parentId:parent.id});queue.push({id:item.id,path:path+"/",depth:parent.depth+1});}
    else{need(item.kind==="file"&&["text/plain","text/markdown","application/json","application/octet-stream"].includes(item.mime),"CENSUS_UNSUPPORTED_FILE");const v=io.readFile(item.id);need(v&&v.id===item.id&&v.parentId===parent.id&&v.name===item.name&&v.trashed===false&&v.mime===item.mime&&typeof v.text==="string"&&v.text.length<=200000,"CENSUS_READ_SCOPE");total+=v.text.length;need(total<=4000000,"CENSUS_SIZE");files.push({path,id:item.id,parentId:parent.id,mime:item.mime,text:v.text,digest:digest(v.text)});}
   }
   if(p.complete)break;token=p.next;tokens.add(token);
  }while(true)
 }
 const order=(a,b)=>a.path<b.path?-1:a.path>b.path?1:0;
 return {root,files:files.sort(order),folders:folders.sort(order),complete:true};
}
function AssembleWorkspaceUpgrade(oldManifest,newManifest,scan,request,digest){
 const need=(v,e)=>{if(!v)throw Error(e)};
 need(request?.ownerManifestVerified===true&&request.maintenanceVerified===true&&scan?.complete===true&&oldManifest.family===newManifest.family,"ASSEMBLE_INPUT");
 // Rebuild manifests to validate content and version, rather than trust provided digests.
 const old=BuildRuleManifest(oldManifest.family,oldManifest.commit,oldManifest.entries,digest),next=BuildRuleManifest(newManifest.family,newManifest.commit,newManifest.entries,digest);
 const om=new Map(old.entries.map(e=>[e.path,e])),nm=new Map(next.entries.map(e=>[e.path,e])),live=new Map(scan.files.map(e=>[e.path,e]));
 need(live.size===scan.files.length&&new Set(scan.files.map(e=>e.id)).size===scan.files.length&&scan.files.every(e=>digest(e.text)===e.digest),"ASSEMBLE_CENSUS");
 const rule=p=>/^(?:[^/]+\.md|\.github\/copilot-instructions\.md)$/.test(p);
 const blocked=[],rules=[],guards=[],staticPaths=[];
 for(const p of new Set([...om.keys(),...nm.keys()])){
  const a=om.get(p),b=nm.get(p),l=live.get(p);
  if(!a||!b||!l){blocked.push({path:p,reason:"ADDED_REMOVED_OR_MISSING"});continue;}
  if(rule(p)){rules.push({path:p,id:l.id,from:a.text,to:b.text,installed:l.text});continue;}
  if(p==="context/project.md"){
   const normalized=b.text.replace(/^- template_version: .*$/m,"- template_version: "+old.version);
   if(normalized!==a.text)blocked.push({path:p,reason:"PROJECT_SCHEMA_CHANGED"});continue;
  }
  if(a.text!==b.text)blocked.push({path:p,reason:"NON_RULE_TEMPLATE_CHANGED"});
  if(!p.startsWith("context/")){staticPaths.push(p);if(l.text!==a.text)blocked.push({path:p,reason:"NON_RULE_CUSTOM_OR_HISTORY"});}
 }
 const project=live.get("context/project.md"),journal=live.get(request.journalPath);
 need(project&&journal&&request.journalPath==="maintenance/upgrade-"+request.upgradeId+".json","ASSEMBLE_JOURNAL");
 let verifiedHistory={files:[],folders:[],digest:null};
 if(request.closedHistory!==undefined){try{verifiedHistory=VerifyClosedHistory(scan,staticPaths,request,digest);}catch(e){blocked.push({path:"history",reason:e.message});}}
 for(const l of scan.files){
  if(l.path===request.journalPath||l.path==="context/project.md"||rules.some(r=>r.path===l.path))continue;
  if(l.path.startsWith("context/")&&l.path.endsWith(".md"))guards.push({path:l.path,id:l.id,text:l.text});
  else if(staticPaths.includes(l.path)||verifiedHistory.files.includes(l.path))guards.push({path:l.path,id:l.id,text:l.text});
  else blocked.push({path:l.path,reason:"UNCLASSIFIED_OR_PENDING_HISTORY"});
 }
 // Only known template infrastructure folders, context subfolders and maintenance allowed.
 const knownFolders=new Set(["maintenance"]);for(const p of om.keys()){const a=p.split("/");a.pop();while(a.length){knownFolders.add(a.join("/"));a.pop()}}
 for(const folder of scan.folders)if(!knownFolders.has(folder.path)&&!verifiedHistory.folders.includes(folder.path)&&!folder.path.startsWith("context/"))blocked.push({path:folder.path,reason:"UNCLASSIFIED_OR_PENDING_FOLDER"});
 if(blocked.length)return {status:"BLOCKED",blocked,writeAuthorized:false};
 const layout={root:scan.root,files:scan.files.map(({path,id,parentId,mime})=>({path,id,parentId,mime})),folders:scan.folders};
 const canonical=v=>JSON.stringify((function sort(o){return Array.isArray(o)?o.map(sort):o&&typeof o==="object"?Object.fromEntries(Object.keys(o).sort().map(k=>[k,sort(o[k])])):o})(v));
 return {status:"READY_FOR_PLAN",input:{workspaceLayoutDigest:digest(canonical(layout)),...(verifiedHistory.digest?{closedHistoryDigest:verifiedHistory.digest}:{}),family:old.family,projectId:request.projectId,upgradeId:request.upgradeId,projectFileId:project.id,journalId:journal.id,projectText:project.text,fromVersion:old.version,toVersion:next.version,fromCommit:old.commit,toCommit:next.commit,timestamp:request.timestamp,manifestsVerified:true,censusComplete:true,pendingCount:0,rules,guards},layout,writeAuthorized:false};
}
function GuardedWorkspaceUpgrade(io,assembled,approval,action,execute){
 const need=(v,e)=>{if(!v)throw Error(e)},canonical=v=>JSON.stringify((function sort(o){return Array.isArray(o)?o.map(sort):o&&typeof o==="object"?Object.fromEntries(Object.keys(o).sort().map(k=>[k,sort(o[k])])):o})(v));
 need(assembled?.status==="READY_FOR_PLAN"&&assembled.layout&&assembled.input,"WORKSPACE_PLAN");
 VerifyUpgradeLayout(assembled,v=>io.digest(v));
 const x=assembled.input,layout=assembled.layout,allowed=new Set([x.projectFileId,x.journalId,...x.rules.map(r=>r.id)]),known=new Set(layout.files.map(f=>f.id));let held=false;
 function fresh(){need(held&&io.maintenanceVerified(x.projectId,x.upgradeId)===true,"WORKSPACE_MAINTENANCE");const s=ScanUpgradeWorkspace(io,layout.root,v=>io.digest(v));const current={root:s.root,files:s.files.map(({path,id,parentId,mime})=>({path,id,parentId,mime})),folders:s.folders};need(canonical(current)===canonical(layout),"WORKSPACE_LAYOUT_CHANGED");return s;}
 const adapter={tryLock(){if(!io.tryLock())return false;held=true;return true},releaseLock(){held=false;io.releaseLock()},digest:v=>io.digest(v),maintenanceVerified:()=>held&&io.maintenanceVerified(x.projectId,x.upgradeId)===true,pendingCensusEmpty(){fresh();return true},read(k){need(known.has(k),"WORKSPACE_READ_SCOPE");const role=layout.files.find(f=>f.id===k),v=io.readFile(k);need(held&&v&&v.id===k&&v.name===role.path.split("/").pop()&&v.parentId===role.parentId&&v.mime===role.mime&&v.trashed===false,"WORKSPACE_READ_SCOPE");return v.text},write(k,v){need(allowed.has(k),"WORKSPACE_WRITE_SCOPE");fresh();adapter.read(k);io.writeText(k,v);need(adapter.read(k)===v,"WORKSPACE_READBACK")}};
 return execute(adapter,x,approval,action);
}
function VerifyUpgradeLayout(assembled,digest){
 const need=(v,e)=>{if(!v)throw Error(e)},canon=v=>JSON.stringify((function sort(o){return Array.isArray(o)?o.map(sort):o&&typeof o==="object"?Object.fromEntries(Object.keys(o).sort().map(k=>[k,sort(o[k])])):o})(v));
 const x=assembled?.input,l=assembled?.layout;
 need(assembled?.status==="READY_FOR_PLAN"&&x&&l&&Array.isArray(l.files)&&Array.isArray(l.folders)&&typeof x.workspaceLayoutDigest==="string"&&x.workspaceLayoutDigest===digest(canon(l)),"UPGRADE_LAYOUT_DIGEST");
 const files=new Map(),paths=new Set(),folders=new Set([l.root]);
 for(const a of l.folders){need(a&&typeof a.id==="string"&&a.id!==l.root&&!folders.has(a.id)&&typeof a.path==="string"&&!paths.has(a.path),"UPGRADE_LAYOUT_ALIAS");folders.add(a.id);paths.add(a.path)}
 for(const a of l.files){need(a&&typeof a.id==="string"&&!folders.has(a.id)&&!files.has(a.id)&&typeof a.path==="string"&&!paths.has(a.path)&&folders.has(a.parentId),"UPGRADE_LAYOUT_ALIAS");files.set(a.id,a.path);paths.add(a.path)}
 for(const a of l.folders)need(folders.has(a.parentId),"UPGRADE_LAYOUT_PARENT");
 const expected=new Map([[x.projectFileId,"context/project.md"],[x.journalId,"maintenance/upgrade-"+x.upgradeId+".json"]]);
 need(expected.size===2&&Array.isArray(x.rules)&&Array.isArray(x.guards),"UPGRADE_LAYOUT_SCOPE");
 for(const a of [...x.rules,...x.guards]){need(a&&!expected.has(a.id),"UPGRADE_LAYOUT_ALIAS");expected.set(a.id,a.path)}
 need(files.size===expected.size&&[...expected].every(([k,p])=>files.get(k)===p),"UPGRADE_LAYOUT_COVERAGE");
 return true;
}
function VerifyClosedHistory(scan,staticPaths,request,digest){
 const need=(v,e)=>{if(!v)throw Error(e)},id=v=>typeof v==="string"&&/^[A-Za-z0-9_-]{1,128}$/.test(v);
 const history=p=>/^(branches|merge-requests|merge-history|conflicts)(\/|$)/.test(p);
 const actual=scan.files.filter(f=>history(f.path)&&!staticPaths.includes(f.path)),dirs=scan.folders.filter(f=>history(f.path)&&!staticPaths.some(p=>p.startsWith(f.path+"/")));
 if(!actual.length&&!dirs.length)return {files:[],folders:[],digest:null};
 const p=request.closedHistory;
 need(p?.format==="owner-closed-history-v1"&&p.projectId===request.projectId&&p.workspaceId===scan.root&&p.ownerVerified===true&&p.legacyJournalVerifiedClean===true&&Array.isArray(p.records)&&p.records.length>0&&p.records.length<=100,"HISTORY_PROOF_REQUIRED");
 const project=scan.files.find(f=>f.path==="context/project.md"),journal=scan.files.find(f=>f.path==="context/sync-journal.md");
 need(project&&journal&&p.projectDigest===digest(project.text)&&p.syncJournalDigest===digest(journal.text),"HISTORY_SNAPSHOT");
 const revs=project.text.split("\n").filter(l=>l.startsWith("- revision: ")),rev=Number(revs[0]?.slice(12));
 need(revs.length===1&&/^(0|[1-9]\d*)$/.test(revs[0].slice(12))&&Number.isSafeInteger(rev),"HISTORY_REVISION");
 const live=new Map(actual.map(f=>[f.id,f])),used=new Set(),bundles=new Set(),mrs=new Set(),revisions=new Set();
 function bind(a,prefix){const f=live.get(a?.id);need(f&&f.path.startsWith(prefix)&&f.path.endsWith(".md")&&a.path===f.path&&a.digest===digest(f.text)&&!used.has(f.id),"HISTORY_FILE_BINDING");used.add(f.id)}
 for(const r of p.records){
  need(r&&id(r.bundleId)&&id(r.mrId)&&!bundles.has(r.bundleId)&&!mrs.has(r.mrId)&&r.outcome==="MERGED"&&r.identityVerified===true&&r.readbackVerified===true&&r.mappingVerified===true&&Number.isSafeInteger(r.baseRevision)&&Number.isSafeInteger(r.resultRevision)&&r.baseRevision>=0&&r.resultRevision>r.baseRevision&&r.resultRevision<=rev&&!revisions.has(r.resultRevision)&&Array.isArray(r.bundleFiles)&&r.bundleFiles.length>0,"HISTORY_RECEIPT_UNVERIFIED");
  bundles.add(r.bundleId);mrs.add(r.mrId);revisions.add(r.resultRevision);bind(r.mr,"merge-requests/");bind(r.receipt,"merge-history/");for(const a of r.bundleFiles)bind(a,"branches/");
 }
 need(used.size===actual.length,"HISTORY_UNCLASSIFIED");
 for(const d of dirs)need(actual.some(f=>f.path.startsWith(d.path+"/")),"HISTORY_UNKNOWN_FOLDER");
 const canon=v=>JSON.stringify((function sort(o){return Array.isArray(o)?o.map(sort):o&&typeof o==="object"?Object.fromEntries(Object.keys(o).sort().map(k=>[k,sort(o[k])])):o})(v));
 return {files:actual.map(f=>f.path),folders:dirs.map(f=>f.path),digest:digest(canon(p))};
}
module.exports={BuildRuleManifest,ScanUpgradeWorkspace,AssembleWorkspaceUpgrade,GuardedWorkspaceUpgrade,VerifyUpgradeLayout,VerifyClosedHistory};
