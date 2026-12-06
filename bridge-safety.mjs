import { createServer } from 'node:net';
import { crc32 } from 'node:zlib';

const [area,port='0']=process.argv.slice(2);
if(!['hall-A','hall-B'].includes(area))throw new Error('需要实际支撑台编号');
let boot=4,pin=false;
const server=createServer(socket=>{
  let bytes=Buffer.alloc(0);
  socket.on('data',chunk=>{
    bytes=Buffer.concat([bytes,chunk]);if(bytes.length<18)return;
    if(bytes.readUInt16LE(0)!==0x73c0){socket.end();return;}
    const mode=bytes[2],sig=bytes[3],ticket=bytes.readUInt16LE(4);
    if(mode===2 && sig===11){pin=true;}
    else if(mode===3){pin=false;boot+=1;}
    else if(mode!==1){socket.end();return;}
    const view=Buffer.alloc(28);
    view.writeUInt16LE(0xc073);
    view[2]=area==='hall-A'?3:4;view[3]=pin?1:0;
    view.writeUInt16LE(boot,4);view.writeUInt16LE(ticket,6);
    view.writeUInt32LE(Math.floor(performance.now()),8);
    const a=bytes.readUInt16LE(6),b=bytes.readUInt16LE(8),c=bytes.readUInt16LE(10);
    view.writeUInt16LE(a,12);view.writeUInt16LE(b,14);view.writeUInt16LE(pin?c:0,16);
    view.writeInt16LE(bytes.readInt16LE(12),18);
    view.writeInt16LE(bytes.readInt16LE(14),20);
    view.writeUInt16LE(bytes.readUInt16LE(16),22);
    view.writeUInt32LE(crc32(view.subarray(0,24)),24);
    socket.end(view);
  });
});
server.listen(Number(port),'127.0.0.1',()=>console.log(server.address().port));
