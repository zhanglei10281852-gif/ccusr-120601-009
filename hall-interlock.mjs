import { createServer } from 'node:http';

const [hall, port='0'] = process.argv.slice(2);
if (!['A3','A6','A8','B-corner-3','B4'].includes(hall)) throw new Error('需要真实前室位置');
const actual={hall,boot:1,physical_door:'closed',platform:'unlatched',things:[],last_stop:null};
const server=createServer(async(req,res)=>{
  let value;
  try{
    if(req.method==='GET'&&req.url==='/door')value=actual;
    else if(req.method==='POST'){
      const parts=[];
      for await(const chunk of req)parts.push(chunk);
      const x=JSON.parse(Buffer.concat(parts));
      if(req.url==='/turnover'&&x.local_boot===actual.boot){
        actual.boot+=1;
        actual.physical_door='closed';
        actual.platform='unlatched';
        value=actual;
      }else if(req.url==='/open'&&x.local_boot===actual.boot&&Number.isFinite(x.sill_mm)&&
               Math.abs(x.sill_mm)<=5&&x.sensor==='paired-contact'&&typeof x.stop==='string'){
        actual.physical_door='open';
        actual.last_stop=x.stop;
        actual.platform=x.platform==='latched'?'latched':'unlatched';
        value=actual;
      }else if(req.url==='/roll-through'&&x.local_boot===actual.boot&&x.stop===actual.last_stop&&
               typeof x.tag==='string'&&Number.isFinite(x.kg)&&x.kg>0&&actual.physical_door==='open'&&
               ['checked-area','equipment-area'].includes(x.mount)){
        if(!actual.things.some(row=>row.tag===x.tag))actual.things.push({tag:x.tag,loc:hall,kg:x.kg,mount:x.mount,at:Date.now()});
        value=actual.things.find(row=>row.tag===x.tag);
      }else res.statusCode=409;
    }else res.statusCode=404;
  }catch{res.statusCode=422;}
  res.setHeader('content-type','application/json');
  res.end(JSON.stringify(value??{}));
});
server.listen(Number(port),'127.0.0.1',()=>console.log(server.address().port));
