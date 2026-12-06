import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { crc32 } from 'node:zlib';

const [source,station,doorTicket]=process.argv.slice(2);
const data=readFileSync(source);
assert.equal(data.length%28,0);
const found=[];
for(let off=0;off<data.length;off+=28){
  const record=data.subarray(off,off+28);
  assert.equal(record.readUInt16BE(0),0xe277);
  assert.equal(crc32(record.subarray(0,24)),record.readUInt32BE(24));
  const note={station:record[2],mode:record[3],ticket:record.readUInt32BE(4),room:record.readUInt16BE(8),
              stop:record.readUInt16BE(10),tare_kg:record.readUInt16BE(12),held_left_kg:record.readUInt16BE(14),
              held_right_kg:record.readUInt16BE(16),measured_gap_mm:record.readInt16BE(18),at:record.readUInt32BE(20)};
  if(note.station===Number(station)&&note.ticket===Number(doorTicket)){
    assert.ok(note.mode<4 && Math.abs(note.measured_gap_mm)<=5);
    found.push(note);
  }
}
assert.ok(found.length,'没有该现场票');
console.log(JSON.stringify(found));
