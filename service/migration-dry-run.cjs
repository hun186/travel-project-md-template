const fs=require('node:fs'),{createHash}=require('node:crypto');
const {BuildFormatMigration}=require('./migration.js'),{ParseMemoryRegistry}=require('./planner.js');
const args=process.argv.slice(2);if(args.length!==2)throw Error('Usage: node service/migration-dry-run.cjs PRIVATE_INPUT.json NEW_PRIVATE_PLAN.json');
const input=JSON.parse(fs.readFileSync(args[0],'utf8'));const result=BuildFormatMigration(input,ParseMemoryRegistry,v=>createHash('sha256').update(v,'utf8').digest('hex'));
fs.writeFileSync(args[1],JSON.stringify(result,null,2)+'\n',{flag:'wx',mode:0o600});console.log(JSON.stringify({status:result.status,changes:result.changes.length,planDigest:result.digest}));
