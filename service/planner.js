function ParseMemoryRegistry(s,digest){
 "use strict";
 const need=(x,e)=>{if(!x)throw Error(e);};
 const obj=x=>x&&typeof x==="object"&&!Array.isArray(x);
 const safe=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
 const formal=x=>typeof x==="string"&&/^[A-Z][A-Z0-9_]*-\d+$/.test(x);
 const own=(x,k)=>Object.prototype.hasOwnProperty.call(x,k);
 const canon=x=>JSON.stringify((function sort(v){return Array.isArray(v)?v.map(sort):obj(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sort(v[k])])):v;})(x));
 const hash=x=>digest(canon(x));
 const same=(a,b)=>canon(a)===canon(b);
 const cell=x=>typeof x==="string"&&x.length<=4000&&!/[\r\n|\\\x00-\x1f]/.test(x)&&x===x.trim();
 const pathOK=x=>typeof x==="string"&&/^context\/(?:domain\/)?[a-z0-9][a-z0-9_-]*\.md$/.test(x)&&!["context/project.md","context/sync-journal.md","context/schema.md","context/memory.md"].includes(x);
 const row=c=>"| "+c.join(" | ")+" |";
 function parse(line){if(!/^\|.*\|$/.test(line))return null;return line.slice(1,-1).split("|").map(x=>x.trim());}

 const reserved=new Set(),locations=new Map(),prefixes=new Set(),fileIds=new Set(),tables={};
 for(const x of s.retiredIds){need(formal(x)&&!reserved.has(x),"RETIRED_ID");reserved.add(x);}
 for(const [path,f] of Object.entries(s.files)){
  need(pathOK(path)&&obj(f)&&safe(f.id)&&!fileIds.has(f.id)&&typeof f.text==="string"&&!f.text.includes("\r")&&f.text.endsWith("\n")&&/^[A-Z][A-Z0-9_]*$/.test(f.prefix)&&!prefixes.has(f.prefix)&&Array.isArray(f.columns)&&f.columns.length>=2&&f.columns.every(cell)&&f.columns[0]==="ID"&&new Set(f.columns).size===f.columns.length,"TABLE_SCHEMA");
  fileIds.add(f.id);prefixes.add(f.prefix);
  const lines=f.text.slice(0,-1).split("\n"), headers=lines.map((l,i)=>same(parse(l),f.columns)?i:-1).filter(i=>i>=0);
  need(headers.length===1,"TABLE_HEADER");const h=headers[0];
  const sep=parse(lines[h+1]||"");need(sep&&sep.length===f.columns.length&&sep.every(x=>/^:?-{3,}:?$/.test(x)),"TABLE_SEPARATOR");
  let end=h+2;
  while(end<lines.length&&lines[end].startsWith("|")){
   const cells=parse(lines[end]);need(cells&&cells.length===f.columns.length&&cells.every(cell)&&formal(cells[0])&&cells[0].startsWith(f.prefix+"-")&&!reserved.has(cells[0]),"TABLE_ROW");
   reserved.add(cells[0]);locations.set(cells[0],{path,index:end});end++;
  }
  // Reject additional table-shaped data outside the one recognized table.
  need(lines.every((l,i)=>i>=h&&i<end||!l.startsWith("|")),"MULTIPLE_TABLES");
  tables[path]={f,lines,end};
 }
 return {reserved,locations,tables};
}
// Restricted deterministic planner; inputs are trusted census/snapshot assertions, not verified Drive data.
function buildMergeProposal(input,digest){
 "use strict";
 const need=(x,e)=>{if(!x)throw Error(e);};
 const obj=x=>x&&typeof x==="object"&&!Array.isArray(x);
 const safe=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
 const formal=x=>typeof x==="string"&&/^[A-Z][A-Z0-9_]*-\d+$/.test(x);
 const own=(x,k)=>Object.prototype.hasOwnProperty.call(x,k);
 const canon=x=>JSON.stringify((function sort(v){return Array.isArray(v)?v.map(sort):obj(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sort(v[k])])):v;})(x));
 const hash=x=>digest(canon(x));
 const same=(a,b)=>canon(a)===canon(b);
 const cell=x=>typeof x==="string"&&x.length<=4000&&!/[\r\n|\\\x00-\x1f]/.test(x)&&x===x.trim();
 const pathOK=x=>typeof x==="string"&&/^context\/(?:domain\/)?[a-z0-9][a-z0-9_-]*\.md$/.test(x)&&!["context/project.md","context/sync-journal.md","context/schema.md","context/memory.md"].includes(x);
 const row=c=>"| "+c.join(" | ")+" |";
 function parse(line){if(!/^\|.*\|$/.test(line))return null;return line.slice(1,-1).split("|").map(x=>x.trim());}
 function field(text,k){const a=text.split("\n").filter(x=>x.startsWith("- "+k+": "));need(a.length===1,"PROJECT_FIELD");return a[0].slice(k.length+4);}
 need(obj(input)&&typeof digest==="function","INPUT");
 const {snapshot:s,catalog:c,bundle:b,timestamp}=input;
 need(obj(s)&&obj(c)&&obj(b)&&safe(s.projectId)&&typeof s.projectText==="string"&&obj(s.files)&&Array.isArray(s.retiredIds),"SNAPSHOT");
 need(Number.isSafeInteger(s.revision)&&s.revision>=0&&field(s.projectText,"project_id")===s.projectId&&field(s.projectText,"revision")===String(s.revision)&&field(s.projectText,"sync_state")==="CLEAN"&&field(s.projectText,"status")==="INITIALIZED"&&field(s.projectText,"memory_protocol")==="branch-v1"&&field(s.projectText,"merge_mode")==="ENFORCED_SERVICE","PROJECT_STATE");
 need(c.complete===true&&c.stable===true&&c.projectId===s.projectId&&c.revision===s.revision&&c.lastBatchId===field(s.projectText,"last_batch_id")&&Array.isArray(c.entries)&&Array.isArray(c.receipts)&&c.journalClean===true,"CATALOG_UNVERIFIED");
 need(s.registryComplete===true,"ID_REGISTRY_INCOMPLETE");
 need(typeof timestamp==="string"&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(timestamp)&&!isNaN(Date.parse(timestamp)),"TIMESTAMP");
 need(safe(b.bundleId)&&safe(b.branchId)&&safe(b.mrId)&&b.projectId===s.projectId&&Number.isSafeInteger(b.baseRevision)&&b.baseRevision>=0&&b.baseRevision<=s.revision&&Array.isArray(b.dependencies)&&Array.isArray(b.operations)&&b.operations.length>0&&b.operations.length<=100,"BUNDLE");
 need(new Set(b.dependencies).size===b.dependencies.length&&b.dependencies.every(safe)&&!b.dependencies.includes(b.bundleId),"DEPENDENCIES");
 const candidates=c.entries.filter(e=>e.bundleId===b.bundleId);
 need(candidates.length===1&&candidates[0].state==="READY"&&candidates[0].mrId===b.mrId&&candidates[0].sealedDigest===hash(b),"BUNDLE_NOT_READY");
 need(!c.receipts.some(r=>r.bundleId===b.bundleId),"EXISTING_RECEIPT");
 const mapping={}, {reserved,locations,tables}=ParseMemoryRegistry(s,digest);
 for(const d of b.dependencies){
  const rs=c.receipts.filter(r=>r.bundleId===d);
  need(rs.length===1&&rs[0].verified===true&&rs[0].projectId===s.projectId&&Number.isSafeInteger(rs[0].resultRevision)&&rs[0].resultRevision<=s.revision&&obj(rs[0].mapping),"DEPENDENCY_UNVERIFIED");
  for(const [tmp,v] of Object.entries(rs[0].mapping)){
   need(/^TMP-[A-Za-z0-9_-]+$/.test(tmp)&&formal(v)&&reserved.has(v)&&(!own(mapping,tmp)||mapping[tmp]===v),"DEPENDENCY_MAPPING");
   mapping[tmp]=v;
  }
 }
 const ownMapping={}, seenOps=new Set();
 for(const o of b.operations){
  need(obj(o)&&own(tables,o.path)&&["add","update"].includes(o.kind)&&Array.isArray(o.values)&&o.values.every(cell)&&o.values.length===tables[o.path].f.columns.length-1,"OPERATION");
  need(!seenOps.has(o.id),"DUPLICATE_OPERATION");seenOps.add(o.id);
  if(o.kind==="add"){
   const prefix="TMP-"+b.branchId+"-"+b.bundleId+"-";
   need(typeof o.id==="string"&&o.id.startsWith(prefix)&&/^\d+$/.test(o.id.slice(prefix.length))&&!own(mapping,o.id),"TEMP_ID");
   const p=tables[o.path].f.prefix;let n=1;while(reserved.has(p+"-"+String(n).padStart(3,"0")))n++;
   // Also disallow equivalent numeric IDs with noncanonical padding.
   while([...reserved].some(x=>x.startsWith(p+"-")&&Number(x.slice(p.length+1))===n))n++;
   const v=p+"-"+String(n).padStart(3,"0");need(!reserved.has(v),"ID_COLLISION");reserved.add(v);mapping[o.id]=v;ownMapping[o.id]=v;
  }else need(formal(o.id)&&locations.get(o.id)?.path===o.path&&Array.isArray(o.base)&&o.base.length===o.values.length&&o.base.every(cell),"UPDATE_BASE");
 }
 function remap(x){
  // TMP identifiers are only supported as whole cells or comma-separated exact IDs.
  const parts=x.split(",").map(v=>v.trim());
  if(parts.some(v=>v.startsWith("TMP-"))){need(parts.every(v=>/^TMP-[A-Za-z0-9_-]+$/.test(v)&&own(mapping,v)||formal(v)&&reserved.has(v)),"UNRESOLVED_TMP");return parts.map(v=>mapping[v]||v).join(", ");}
  need(!x.includes("TMP-"),"EMBEDDED_TMP_UNSUPPORTED");return x;
 }
 const touched=new Set();
 for(const o of b.operations){
  const t=tables[o.path],values=o.values.map(remap);
  if(o.kind==="add"){
   const cells=[mapping[o.id],...values];
   // Exact duplicate payload is a review conflict, not automatic deduplication.
   for(let i=0;i<t.lines.length;i++){const old=parse(t.lines[i]);need(!old||!formal(old[0])||!same(old.slice(1),values),"DUPLICATE_PAYLOAD_REVIEW");}
   t.lines.splice(t.end++,0,row(cells));
  }else{
   const loc=locations.get(o.id),actual=parse(t.lines[loc.index]);
   need(actual&&actual[0]===o.id,"ROW_SHIFT");
   const merged=actual.slice(1);
   for(let i=0;i<values.length;i++){
    if(values[i]===o.base[i])continue;
    need(merged[i]===o.base[i]||merged[i]===values[i],"FIELD_CONFLICT");
    merged[i]=values[i];
   }
   if(!same(actual.slice(1),merged))t.lines[loc.index]=row([o.id,...merged]);
  }
  touched.add(o.path);
 }
 const targets=[...touched].sort().map(path=>({path,id:tables[path].f.id,before:tables[path].f.text,after:tables[path].lines.join("\n")+"\n"})).filter(t=>t.before!==t.after);
 need(targets.length<=20,"TARGET_LIMIT");
 const plan={projectId:s.projectId,bundleId:b.bundleId,mrId:b.mrId,baseRevision:s.revision,timestamp,projectBefore:s.projectText,targets,mapping:ownMapping};
 need(canon(plan).length<=200000,"PLAN_SIZE");
 return {format:"merge-proposal-v1",state:"REVIEW_REQUIRED",bundleDigest:hash(b),snapshotDigest:hash(s),catalogDigest:hash(c),planDigest:hash(plan),plan};
}
function verifyApprovedProposal(envelope,digest){
 const need=(v,e)=>{if(!v)throw Error(e);};
 const canonical=x=>JSON.stringify((function sort(v){return Array.isArray(v)?v.map(sort):v&&typeof v==="object"?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sort(v[k])])):v;})(x));
 need(envelope&&envelope.format==="owner-approved-plan-v1"&&envelope.decision==="APPROVED"&&envelope.proposal?.format==="merge-proposal-v1"&&envelope.proposal.state==="REVIEW_REQUIRED","APPROVAL_REQUIRED");
 const p=envelope.proposal;
 need(typeof digest==="function"&&p.plan&&p.planDigest===digest(canonical(p.plan))&&envelope.approvedProposalDigest===digest(canonical(p)),"APPROVAL_DIGEST");
 // Trust comes from owner-only file/identity, never from these JSON fields.
 return p.plan;
}
if(typeof module!=='undefined')module.exports={buildMergeProposal,verifyApprovedProposal,ParseMemoryRegistry};
