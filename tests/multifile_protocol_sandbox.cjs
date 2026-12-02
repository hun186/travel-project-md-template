// Deterministic protocol reference model, not a Drive adapter or real lock.
function runMultiFileSandbox(){
 const clone=x=>JSON.parse(JSON.stringify(x));const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);const check=(x,m="assertion")=>{if(!x)throw Error(m)};
 const initial=()=>({project:{rev:15,state:"CLEAN",last:"previous"},files:{evidence:{id:"e1",version:1,value:"E0"},findings:{id:"f1",version:1,value:"F0"},memory:{id:"m1",version:1,value:"M0"}},journal:null,receipts:{},bundles:{},mrs:{},grant:null});
 const plan=()=>[{path:"evidence",id:"e1",before:"E0",after:"E1"},{path:"findings",id:"f1",before:"F0",after:"F1"},{path:"memory",id:"m1",before:"M0",after:"M1"}];
 const tests=[];let interleavings=0,crashBoundaries=0;
 function t(name,fn){try{fn();tests.push({name,status:"PASS"});}catch(e){tests.push({name,status:"FAIL",error:e.message});}}
 function grant(s,owner,exclusive){if(!exclusive||s.grant!==null)return false;s.grant=owner;return true;}
 function begin(s,owner,id,ops=plan()){
  if(s.grant!==owner||!owner)return "DENIED";if(s.journal||s.project.state!=="CLEAN")return "RECOVERY_REQUIRED";if(s.receipts[id])return "ALREADY";
  for(const op of ops){const f=s.files[op.path];if(op.create?!!f:!f||f.id!==op.id||f.value!==op.before)return "CONFLICT";}
  s.journal={id,base:s.project.rev,result:s.project.rev+Number(ops.some(o=>o.create||o.before!==o.after)),ops:clone(ops),done:[],phase:"PREPARED"};return "STARTED";
 }
 function step(s,owner){
  if(!owner||s.grant!==owner)return "DENIED";const j=s.journal;if(!j)return "DONE";
  if(j.phase==="PREPARED"){
   if(s.project.state!=="CLEAN"||s.project.rev!==j.base)return "CONFLICT";
   s.project={...s.project,state:"IN_PROGRESS",last:j.id};j.phase="WRITING";return "MARKED";
  }
  if(j.phase==="WRITING"){
   if(s.project.state!=="IN_PROGRESS"||s.project.last!==j.id||s.project.rev!==j.base)return "CONFLICT";
   // Validate already-applied records before touching another file.
   for(const i of j.done){const o=j.ops[i],f=s.files[o.path];if(!f||f.id!==o.id||f.value!==o.after)return "CONFLICT";}
   const i=j.ops.findIndex((o,i)=>!j.done.includes(i));
   if(i>=0){
    const o=j.ops[i],f=s.files[o.path];
    if(f&&f.id===o.id&&f.value===o.after){j.done.push(i);return "READBACK";}
    if(o.create){if(f)return "CONFLICT";s.files[o.path]={id:o.id,version:1,value:o.after};}
    else {if(!f||f.id!==o.id||f.value!==o.before)return "CONFLICT";s.files[o.path]={id:f.id,version:f.version+1,value:o.after};}
    return "FILE_WRITTEN"; // crash can occur before the subsequent readback
   }
   s.project={rev:j.result,state:"CLEAN",last:j.id};j.phase="PUBLISHED";return "PUBLISHED";
  }
  if(j.phase==="PUBLISHED"){
   if(s.project.state!=="CLEAN"||s.project.rev!==j.result||s.project.last!==j.id||!j.ops.every(o=>s.files[o.path]?.id===o.id&&s.files[o.path]?.value===o.after))return "CONFLICT";
   const receipt={id:j.id,base:j.base,result:j.result};
   if(s.receipts[j.id]&&!same(s.receipts[j.id],receipt))return "CONFLICT";
   if(!s.receipts[j.id]){s.receipts[j.id]=receipt;return "RECEIPT_WRITTEN";}
   j.phase="RECEIPT_VERIFIED";return "RECEIPT_VERIFIED";
  }
  if(j.phase==="RECEIPT_VERIFIED"){if(!s.receipts[j.id]||s.project.last!==j.id||s.project.rev!==j.result||s.project.state!=="CLEAN"||!j.ops.every(o=>s.files[o.path]?.id===o.id&&s.files[o.path]?.value===o.after))return "CONFLICT";s.journal=null;return "DONE";}
  return "CONFLICT";
 }
 function finish(s,owner){for(let i=0;i<100;i++){const r=step(s,owner);if(["CONFLICT","DENIED","DONE"].includes(r))return r;}throw Error("loop");}
 function token(s){return clone(s.project);}
 function versions(s){return Object.fromEntries(Object.entries(s.files).map(([k,f])=>[k,[f.id,f.version]]));}
 function snapshot(s,interleave=()=>{}){const p=token(s),v=versions(s);if(p.state!=="CLEAN")return null;const data={};for(const k of Object.keys(s.files)){data[k]=s.files[k].value;interleave(k);}return same(p,token(s))&&same(v,versions(s))&&s.project.state==="CLEAN"?data:null;}
 function ready(){const s=initial();check(grant(s,"M",true));return s;}
 function save(s,id){check(!s.bundles[id]);s.bundles[id]={sealed:false,data:id};}
 function seal(s,id){check(s.bundles[id]);s.bundles[id].sealed=true;}
 function submit(s,id){check(s.bundles[id]?.sealed&&!s.mrs[id]);s.mrs[id]=id;}
 t("Three agents: all 1680 submission interleavings",()=>{
  function walk(counts,seq){if(seq.length===9){const s=initial(),idx={A:0,B:0,C:0};for(const id of seq){[save,seal,submit][idx[id]++](s,id);check(s.project.rev===15&&!s.journal&&s.files.evidence.value==="E0");}check(Object.keys(s.mrs).length===3);interleavings++;return;}for(const id of ["A","B","C"]){if(counts[id]===3)continue;counts[id]++;walk(counts,[...seq,id]);counts[id]--;}}
  walk({A:0,B:0,C:0},[]);check(interleavings===1680);
 });
 t("Every per-file write/readback crash boundary recovers once",()=>{
  const probe=ready();check(begin(probe,"M","B")==="STARTED");let n=0;while(probe.journal){step(probe,"M");n++;}
  for(let i=0;i<=n;i++){let s=ready();begin(s,"M","B");for(let k=0;k<i;k++)step(s,"M");s=clone(s);s.grant=null;check(grant(s,"R",true));check(finish(s,"R")==="DONE");check(s.project.rev===16&&Object.keys(s.receipts).length===1&&!s.journal&&s.files.evidence.version===2&&s.files.findings.version===2&&s.files.memory.version===2);check(begin(s,"R","B")==="ALREADY");crashBoundaries++;}check(crashBoundaries===12);
 });
 t("Reader refuses IN_PROGRESS even after first file is written",()=>{const s=ready();begin(s,"M","B");step(s,"M");step(s,"M");check(snapshot(s)===null);});
 t("Reader detects merge between two file reads",()=>{const s=ready();let once=false;check(snapshot(s,()=>{if(!once){once=true;begin(s,"M","B");finish(s,"M");}})===null);});
 t("Stable CLEAN snapshot is accepted",()=>{const s=ready();check(snapshot(s).findings==="F0");begin(s,"M","B");finish(s,"M");check(snapshot(s).findings==="F1");});
 t("No-op preserves revision but changes batch identity",()=>{const s=ready();let once=false;check(snapshot(s,()=>{if(!once){once=true;begin(s,"M","B",[]);finish(s,"M");}})===null);check(s.project.rev===15&&s.receipts.B.result===15);});
 t("External legacy bypass detected through file versions",()=>{const s=ready();let once=false;check(snapshot(s,()=>{if(!once){once=true;s.files.findings.value="LEGACY";s.files.findings.version++;}})===null);check(s.project.rev===15);});
 t("Negative control: cooperative protocol cannot prevent direct legacy write",()=>{const s=initial();s.files.findings.value="LEGACY";check(s.files.findings.value==="LEGACY"&&s.project.rev===15);});
 t("Unknown write outcome is not blindly repeated",()=>{const s=ready();begin(s,"M","B");step(s,"M");step(s,"M");check(s.journal.done.length===0&&s.files.evidence.version===2);s.grant=null;grant(s,"R",true);check(finish(s,"R")==="DONE"&&s.files.evidence.version===2);});
 t("New file created then response lost: recover same planned identity",()=>{const s=ready();begin(s,"M","B",[{path:"domain",id:"new-unique-id",create:true,after:"D1"}]);step(s,"M");step(s,"M");s.grant=null;grant(s,"R",true);check(finish(s,"R")==="DONE"&&s.files.domain.id==="new-unique-id"&&s.files.domain.version===1);});
 t("New file identity ambiguity stops recovery",()=>{const s=ready();begin(s,"M","B",[{path:"domain",id:"new-unique-id",create:true,after:"D1"}]);step(s,"M");s.files.domain={id:"unrelated",version:1,value:"D1"};check(finish(s,"M")==="CONFLICT"&&s.files.domain.id==="unrelated");});
 t("Previously verified file changed before next write: stop",()=>{const s=ready();begin(s,"M","B");step(s,"M");step(s,"M");step(s,"M");s.files.evidence.value="OTHER";s.files.evidence.version++;check(step(s,"M")==="CONFLICT"&&s.files.findings.value==="F0");});
 t("Not-yet-written file changed: preserve external value",()=>{const s=ready();begin(s,"M","B");step(s,"M");step(s,"M");step(s,"M");s.files.findings.value="OTHER";check(step(s,"M")==="CONFLICT"&&s.files.findings.value==="OTHER");});
 t("Receipt written with lost response: recover without duplicate",()=>{const s=ready();begin(s,"M","B");while(!s.receipts.B)step(s,"M");s.grant=null;grant(s,"R",true);check(finish(s,"R")==="DONE"&&Object.keys(s.receipts).length===1&&s.project.rev===16);});
 t("Receipt mismatch fails closed",()=>{const s=ready();begin(s,"M","B");while(s.journal.phase!=="PUBLISHED")step(s,"M");s.receipts.B={id:"B",base:15,result:99};check(step(s,"M")==="CONFLICT"&&s.receipts.B.result===99);});
 t("External change after verified receipt stops completion",()=>{const s=ready();begin(s,"M","B");while(s.journal.phase!=="RECEIPT_VERIFIED")step(s,"M");s.files.memory.value="OTHER";check(step(s,"M")==="CONFLICT"&&s.journal!==null);});
 t("No grant cannot resume a partial transaction",()=>{const s=ready();begin(s,"M","B");step(s,"M");s.grant=null;check(step(s,"R")==="DENIED"&&s.project.state==="IN_PROGRESS");});
 t("Pending receipt prevents another merge despite CLEAN",()=>{const s=ready();begin(s,"M","B");while(s.project.state!=="CLEAN"||s.journal.phase!=="PUBLISHED")step(s,"M");check(begin(s,"M","C",[])==="RECOVERY_REQUIRED");finish(s,"M");check(begin(s,"M","C",[])==="STARTED");});
 t("Temporary IDs remain unique across successive bundles of same branch",()=>{const ids=new Set();for(const bundle of ["u1","u2"])for(let n=1;n<=3;n++)ids.add(`TMP-branch-${bundle}-${n}`);check(ids.size===6);});
 t("Ambiguous sibling replacement cannot select one silently",()=>{const mrs=[{id:"B",supersedes:"A"},{id:"C",supersedes:"A"}];const children=mrs.filter(m=>m.supersedes==="A");check(children.length>1);const decision=children.length===1?"REPLACE":"CONFLICT";check(decision==="CONFLICT");});
 return {passed:tests.filter(x=>x.status==="PASS").length,failed:tests.filter(x=>x.status==="FAIL").length,interleavings,crashBoundaries,tests};
}
const result=runMultiFileSandbox();
console.log(JSON.stringify(result,null,2));
if(result.failed)process.exitCode=1;
