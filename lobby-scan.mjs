import { createSocket } from 'node:dgram';
import { crc32 } from 'node:zlib';

const [direction,port='0']=process.argv.slice(2);
if(!['lobby','car'].includes(direction))throw new Error('需要门厅或轿厢测距端');
const s=createSocket('udp4');
let boot=direction==='lobby'?6:9;
s.on('message',(request,peer)=>{
  if(request.length!==14||request.readUInt16LE(0)!==0x3523)return;
  const ticket=request.readUInt16LE(4), pose=request.readInt16LE(6);
  const left=request.readUInt16LE(8), right=request.readUInt16LE(10);
  if(request[2]===3)boot+=1;
  const p=Buffer.alloc(44);
  p.writeUInt16LE(0x2335);
  p[2]=direction==='lobby'?1:2;
  p[3]=boot;
  p.writeUInt16LE(ticket,4);
  p.writeInt16LE(pose,6);
  p.writeUInt32LE(Math.floor(performance.now()),8);
  p.writeUInt16LE(left,12);p.writeUInt16LE(right,14);
  for(let i=0;i<6;i++){
    const along=i*160-400;
    p.writeInt16LE(direction==='lobby'?along:70-along,16+i*4);
    p.writeInt16LE(900-i*130+pose,18+i*4);
  }
  p.writeUInt32LE(crc32(p.subarray(0,40)),40);
  s.send(p,peer.port,peer.address);
});
s.bind(Number(port),'127.0.0.1',()=>console.log(s.address().port));
