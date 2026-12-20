const {challengeBatch}=require('../engine.js'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
for(const [name,total] of [['one',10],['two',20],['three',29]]){
 const {bundle,uri}=require('../fixtures/'+name+'.json');
 const pin=fs.readFileSync(__dirname+'/../fixtures/'+name+'.sponsor','utf8').trim();
 const report=await challengeBatch(bundle,pin,uri,1);
 assert.equal(report.blocked.length,total);
 await assert.rejects(challengeBatch(bundle,pin,uri+'&extra=1',1),/Request mismatch/);
 console.log(name,total,'blocked; invalid baseline rejected');
}
})().catch(e=>{console.error(e);process.exitCode=1});
