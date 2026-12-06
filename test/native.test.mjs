import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { connect } from 'node:net';
import { once } from 'node:events';
import { crc32 } from 'node:zlib';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const fixture = name => readFileSync(new URL('../fixtures/' + name, import.meta.url));
const config = name => JSON.parse(fixture(name));

async function start(t, program, role, ...args) {
  const child = spawn(process.execPath, [program, role, '0', ...args], { stdio:['ignore','pipe','inherit'] });
  t.after(() => child.kill());
  const [chunk] = await once(child.stdout, 'data');
  return { child, port:Number(chunk.toString().trim()) };
}

async function rpc(port, req) {
  const socket = connect(port, '127.0.0.1', () => socket.end(JSON.stringify(req) + '\n'));
  const blocks = [];
  for await (const block of socket) blocks.push(block);
  return blocks.length ? JSON.parse(Buffer.concat(blocks)) : undefined;
}

test('原始采集包的边界和校验', () => {
  const layout = config('binary-layout.json');
  const wire = fixture(layout.path);
  const width = layout.bytes_with_crc;
  assert.equal(wire.length % width, 0);
  assert.equal(wire.readUInt32LE(width - 4), layout.golden_first_crc32);
  for (let offset = 0; offset < wire.length; offset += width) {
    assert.equal(crc32(wire.subarray(offset, offset + width - 4)), wire.readUInt32LE(offset + width - 4));
  }
});

test('独立现场接头失联与采用回读', { timeout:6000 }, async t => {
  for (const [role, profile] of Object.entries(config('panel-map.json'))) {
    const { port } = await start(t,'field-panel.mjs',role);
    const [op, values] = Object.entries(profile.controls)[0];
    const control = { op, value:values.find(value => value !== profile.initial), boot:profile.boot, job:'floor-91' };
    assert.equal(await rpc(port,control),undefined);
    const physical = await rpc(port,{ op:'read' });
    assert.equal(physical.endpoint,role);
    if (profile.first === 'adopt-before-drop') {
      assert.equal(physical.applied[0].position, control.value);
      assert.equal((await rpc(port,control)).serial, physical.applied[0].serial);
    } else {
      assert.equal(physical.boot, profile.boot+1);
      assert.equal(physical.applied.length,0);
      assert.equal((await rpc(port,control)).rejected,'physical-parameter');
      assert.equal((await rpc(port,{...control,boot:physical.boot})).position,control.value);
    }
    const reading = await rpc(port,{op:'capture',offset:3,length:15});
    assert.deepEqual(Buffer.from(reading.bytes,'base64'),fixture(profile.trace).subarray(3,18));
  }
});

test('分站收到实际来件并独立重开读取', { timeout:6000 }, async t => {
  const dir = await mkdtemp(join(tmpdir(),'native-desk-'));
  t.after(() => rm(dir,{force:true,recursive:true}));
  for (const [role, desk] of Object.entries(config('desk-map.json'))) {
    const file = join(dir,role + '.journal');
    const receiver = await start(t,'local-intake.mjs',role,file);
    const ticket = { ref:'r-592',[desk.route[0]]:desk.route[1] };
    for (const name of desk.identities) ticket[name] = 'local-part-515';
    for (const name of desk.quantities) ticket[name] = 19.2;
    if (desk.interval.length) {
      ticket[desk.interval[0]] = 35;
      ticket[desk.interval[1]] = 90;
    }
    const incoming = 'http://127.0.0.1:' + receiver.port + desk.path;
    const result = await fetch(incoming,{method:'POST',body:JSON.stringify(ticket)});
    assert.equal(result.status,200);
    assert.equal((await result.json()).desk,role);
    const exited = once(receiver.child, 'exit');
    receiver.child.kill();
    await exited;
    const restarted = await start(t,'local-intake.mjs',role,file);
    const record = await fetch('http://127.0.0.1:' + restarted.port + desk.path + '/' + ticket.ref);
    assert.deepEqual((await record.json()).item,ticket);
  }
});
