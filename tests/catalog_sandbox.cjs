const {createHash}=require('node:crypto');
const {scanMemoryCatalog}=require('../service/catalog.js');
function runCatalogTests(scan,digest){
 const ok=(v,m="assertion")=>{if(!v)throw Error(m);}, clone=x=>JSON.parse(JSON.stringify(x));
 const canon=x=>JSON.stringify((function sort(v){return Array.isArray(v)?v.map(sort):v&&typeof v==="object"?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sort(v[k])])):v;})(x)),hash=x=>digest(canon(x));
 const cfg={projectId:"P",workspaceId:"W",projectFileId:"project",journalFileId:"journal",folders:{mr:"MR",receipt:"RC",conflict:"CF",branches:"BR"},maxFiles:300,maxPages:30};
 const project="- project_id: P\n- status: INITIALIZED\n- memory_protocol: branch-v1\n- merge_mode: ENFORCED_SERVICE\n- revision: 15\n- sync_state: CLEAN\n- last_batch_id: old\n";
 const J="# Service merge journal v1\n",R="# Service merge receipt v1\n",M="# Service memory MR v1\n",B="# Service sealed bundle v1\n",C="# Service conflict v1\n";
 const pack=(h,v)=>h+JSON.stringify(v)+"\n",slot="# Reserved service receipt — not merged\n";
 function fresh(){
  const files={MR:[],RC:[],CF:[]},bs={},main={project,journal:pack(J,{state:"IDLE"})};
  const add=(k,bundleExtra={},mrExtra={})=>{const b={projectId:"P",bundleId:k,branchId:"A",mrId:"MR_"+k,baseRevision:14,dependencies:[],operations:[{kind:"add",path:"context/findings.md",id:"TMP-A-"+k+"-1",values:["claim"]}],...bundleExtra};const f={id:"file_"+k,parentId:"branch_"+k,name:"bundle-"+k+".md",text:pack(B,b)};bs[f.id]=f;const m={projectId:"P",workspaceId:"W",mrId:b.mrId,bundleId:k,branchFolderId:f.parentId,bundleFileId:f.id,sealedDigest:hash(b),...mrExtra};files.MR.push({id:"mr_"+k,parentId:"MR",name:"mr-"+m.mrId+".md",text:pack(M,m)});return b;};
  const receipt=(k,extra={})=>files.RC.push({id:"r_"+k,parentId:"RC",name:"receipt-"+k+".md",text:pack(R,{projectId:"P",bundleId:k,mrId:"MR_"+k,batchId:k,baseRevision:13,resultRevision:14,outcome:"MERGED",planDigest:digest("plan"),targets:[{path:"context/findings.md",id:"F"}],mapping:{["TMP-A-"+k+"-1"]:"FND-001"},...extra})});
  const conflict=k=>files.CF.push({id:"c_"+k,parentId:"CF",name:"conflict-C_"+k+".md",text:pack(C,{projectId:"P",bundleId:k,conflictId:"C_"+k})});
  const io={digest,readMain:k=>main[k],assertFolder:(k,p)=>{ok((k.startsWith("branch_")&&p==="BR")||(["MR","RC","CF","BR"].includes(k)&&p==="W"),"folder scope");},readBundle:(k,p)=>{const f=bs[k];ok(f&&f.parentId===p,"bundle scope");return clone(f);},listPage:(k,token)=>{const a=files[k],i=token===null?0:Number(token);const next=i+2;return {files:clone(a.slice(i,next)),complete:next>=a.length,next:next>=a.length?null:String(next)};}};
  return {files,bs,main,add,receipt,conflict,io};
 }
 const tests=[];function t(name,fn){try{fn();tests.push({name,status:"PASS"});}catch(e){tests.push({name,status:"FAIL",error:e.message});}}
 function denied(fn,code){let e;try{fn();}catch(x){e=x;}ok(e&&(!code||e.message===code),"expected "+code+" got "+e?.message);}
 const run=x=>scan(x.io,cfg),state=(r,k)=>r.catalog.entries.find(e=>e.bundleId===k)?.state;
 t("Empty stable catalog is complete",()=>{const x=fresh(),r=run(x);ok(r.catalog.complete&&r.catalog.entries.length===0);});
 t("Multi-page scan finds all sealed MR and deterministic output",()=>{const x=fresh();for(const k of ["D","A","C","B","E"])x.add(k);const r=run(x);ok(r.catalog.entries.length===5&&r.catalog.entries[0].bundleId==="A"&&Object.keys(r.selectedBundles).length===5);ok(canon(r)===canon(run(x)));});
 t("Listing order does not affect digest",()=>{const x=fresh();for(const k of ["A","B","C"])x.add(k);const r=run(x);x.files.MR.reverse();ok(canon(r)===canon(run(x)));});
 t("Receipt identifies MERGED and unlocks dependent MR",()=>{const x=fresh();x.add("A");x.add("B",{dependencies:["A"]});x.receipt("A");const r=run(x);ok(state(r,"A")==="MERGED"&&state(r,"B")==="READY"&&r.catalog.receipts[0].verified);});
 t("Missing or cyclic dependencies remain blocked",()=>{const x=fresh();x.add("A",{dependencies:["B"]});x.add("B",{dependencies:["A"]});x.add("C",{dependencies:["Z"]});ok(run(x).catalog.entries.every(e=>e.state==="DEPENDENCY"));});
 t("Reserved receipt does not unlock dependencies",()=>{const x=fresh();x.add("A");x.add("B",{dependencies:["A"]});x.files.RC.push({id:"r_A",parentId:"RC",name:"receipt-A.md",text:slot});const r=run(x);ok(state(r,"A")==="READY"&&state(r,"B")==="DEPENDENCY"&&!r.catalog.receipts.length);});
 t("Conflict record prevents proposal selection",()=>{const x=fresh();x.add("A");x.conflict("A");const r=run(x);ok(state(r,"A")==="CONFLICT"&&!r.selectedBundles.A);});
 t("Replacement blocks predecessor; merged predecessor requires rebase",()=>{const x=fresh();x.add("A");x.add("B",{supersedes:"A"});let r=run(x);ok(state(r,"A")==="SUPERSEDED"&&state(r,"B")==="READY");x.receipt("A");r=run(x);ok(state(r,"A")==="MERGED"&&state(r,"B")==="REBASE_REQUIRED");});
 t("Sibling replacements are ambiguous",()=>{const x=fresh();x.add("A");x.add("B",{supersedes:"A"});x.add("C",{supersedes:"A"});ok(run(x).catalog.entries.every(e=>e.state==="CONFLICT"));});
 t("Supersession cycles blocked",()=>{const x=fresh();x.add("A",{supersedes:"B"});x.add("B",{supersedes:"A"});ok(run(x).catalog.entries.every(e=>e.state==="CONFLICT"));});
 t("Duplicate MR envelope blocks bundle",()=>{const x=fresh();x.add("A");x.files.MR.push({...x.files.MR[0],id:"duplicate"});ok(state(run(x),"A")==="CONFLICT");});
 t("Duplicate reserved and real receipt rejected",()=>{const x=fresh();x.add("A");x.receipt("A");x.files.RC.push({id:"extra",parentId:"RC",name:"receipt-A.md",text:slot});denied(()=>run(x),"RECEIPT_AMBIGUOUS");});
 t("Tampered bundle digest rejected",()=>{const x=fresh();x.add("A");const f=x.bs.file_A;f.text=f.text.replace("claim","changed");denied(()=>run(x),"BUNDLE_INVALID");});
 t("Wrong project or workspace rejected",()=>{for(const k of ["projectId","workspaceId"]){const x=fresh();x.add("A",{}, {[k]:"OTHER"});denied(()=>run(x),"MR_SCOPE");}});
 t("Bundle outside configured branch folder rejected",()=>{const x=fresh();x.add("A");x.bs.file_A.parentId="elsewhere";denied(()=>run(x),"bundle scope");});
 t("Unknown legacy receipt is not ignored",()=>{const x=fresh();x.files.RC.push({id:"legacy",parentId:"RC",name:"old.md",text:"# old receipt\n"});denied(()=>run(x),"UNSUPPORTED_FORMAT");});
 t("Explicit non-data file digest is checked",()=>{const x=fresh();x.files.MR.push({id:"readme",parentId:"MR",name:"README.md",text:"doc"});const c={...cfg,ignore:{readme:digest("doc")}};ok(scan(x.io,c).catalog.complete);x.files.MR[0].text="changed";denied(()=>scan(x.io,c),"IGNORED_FILE_CHANGED");});
 t("Page budget never yields a false complete census",()=>{const x=fresh();for(const k of ["A","B","C"])x.add(k);denied(()=>scan(x.io,{...cfg,maxPages:1}),"SCAN_PARTIAL");});
 t("File budget stops entire scan",()=>{const x=fresh();x.add("A");denied(()=>scan(x.io,{...cfg,maxFiles:1}),"SCAN_BUDGET");});
 t("Repeated page token fails closed",()=>{const x=fresh();x.io.listPage=()=>({files:[],complete:false,next:"same"});denied(()=>run(x),"PAGE_CURSOR");});
 t("Repeated file ID across pages rejected",()=>{const x=fresh();x.add("A");x.io.listPage=(k,t)=>k==="MR"?{files:clone(x.files.MR),complete:t!==null,next:t===null?"2":null}:{files:[],complete:true,next:null};denied(()=>run(x),"FILE_SCOPE_OR_DUPLICATE");});
 t("API error propagates without complete result",()=>{const x=fresh();x.io.listPage=()=>{throw Error("API_FAILED");};denied(()=>run(x),"API_FAILED");});
 t("Pending journal blocks census",()=>{const x=fresh();x.main.journal=pack(J,{state:"PENDING"});denied(()=>run(x),"JOURNAL_PENDING");});
 t("Completed journal must match exact latest receipt",()=>{const x=fresh();x.receipt("A",{resultRevision:15,baseRevision:14});x.main.project=x.main.project.replace("last_batch_id: old","last_batch_id: A");x.main.journal=pack(J,{state:"COMPLETED",bundleId:"A",slot:"r_A",digest:digest("plan"),resultRevision:15});ok(run(x).catalog.complete);x.main.journal=x.main.journal.replace("r_A","bad");denied(()=>run(x),"JOURNAL_RECEIPT_MISMATCH");});
 t("Main changes during scan cause refusal",()=>{const x=fresh(),orig=x.io.listPage;x.io.listPage=(...a)=>{x.main.project=x.main.project.replace("revision: 15","revision: 16");return orig(...a);};denied(()=>run(x),"MARKERS_CHANGED");});
 t("New MR between scans invalidates census",()=>{const x=fresh(),orig=x.io.listPage;let n=0;x.io.listPage=(k,t)=>{if(k==="MR"&&++n===2)x.add("A");return orig(k,t);};denied(()=>run(x),"CENSUS_UNSTABLE");});
 t("Content change between scans invalidates census",()=>{const x=fresh(),orig=x.io.listPage;let n=0;x.add("A");x.io.listPage=(k,t)=>{if(k==="MR"&&++n===2){const f=x.bs.file_A,b=JSON.parse(f.text.slice(B.length));b.operations[0].values=["updated"];f.text=pack(B,b);const m=JSON.parse(x.files.MR[0].text.slice(M.length));m.sealedDigest=hash(b);x.files.MR[0].text=pack(M,m);}return orig(k,t);};denied(()=>run(x),"CENSUS_UNSTABLE");});
 t("Envelope cannot spoof observed Drive file ID",()=>{const x=fresh();x.add("A",{},{fileId:"spoofed"});ok(run(x).catalog.entries[0].sourceFileId==="mr_A");});
 t("Receipt outcome and target identity must be consistent",()=>{const x=fresh();x.receipt("A",{targets:[]});denied(()=>run(x),"RECEIPT_INVALID");const y=fresh();y.receipt("A",{targets:[{path:"context/project.md",id:"F"}]});denied(()=>run(y),"RECEIPT_TARGET");});
 return {passed:tests.filter(t=>t.status==="PASS").length,failed:tests.filter(t=>t.status==="FAIL").length,tests};
}
const r=runCatalogTests(scanMemoryCatalog,v=>createHash('sha256').update(v,'utf8').digest('hex'));console.log(JSON.stringify(r,null,2));if(r.failed)process.exitCode=1;
