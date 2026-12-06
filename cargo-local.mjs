import { createServer } from 'node:http';
import { readFileSync, writeFileSync, renameSync } from 'node:fs';

const [floor,port='0',disk]=process.argv.slice(2);
if(!['A8','B4'].includes(floor)||!disk)throw new Error('需要现地搬运架');
let state={floor,boot:1,carriers:{},photos:[],ticket:0};
try{state=JSON.parse(readFileSync(disk));if(state.floor!==floor)throw new Error('不是当前台');state.boot+=1;}
catch(e){if(e.code!=='ENOENT')throw e;}
function save(){writeFileSync(disk+'.tmp',JSON.stringify(state));renameSync(disk+'.tmp',disk);}
function adopt(x){
  if(x.boot!==state.boot||typeof x.tag!=='string'||typeof x.code!=='string')return false;
  const part=state.carriers[x.tag];
  if(x.event==='receive'&&!part&&x.witness==='floor-contact'&&typeof x.bay==='string'){
    state.carriers[x.tag]={tag:x.tag,bay:x.bay,code:x.code,stage:'at-floor'};
  }else if(x.event==='moved'&&part&&part.code===x.code&&part.stage==='at-floor'&&x.witness==='cargo-left'){
    part.stage='local-moved';
  }else if(x.event==='handoff'&&part?.stage==='local-moved'&&part.code===x.code&&x.witness==='recipient-in'){
    part.stage='released';
  }else return false;
  state.photos.push({event:x.event,tag:x.tag,seen:x.witness,local_seq:++state.ticket,received_at:Date.now()});
  save();return true;
}
const srv=createServer(async(req,res)=>{
  try{
    if(req.method==='POST'&&req.url==='/carrier'){
      const body=[];for await(const chunk of req)body.push(chunk);
      if(!adopt(JSON.parse(Buffer.concat(body))))res.statusCode=409;
    }else if(req.method!=='GET'||req.url!=='/carrier')res.statusCode=404;
  }catch{res.statusCode=422;}
  res.setHeader('content-type','application/json');res.end(JSON.stringify(state));
});
save();
srv.listen(Number(port),'127.0.0.1',()=>console.log(srv.address().port));
