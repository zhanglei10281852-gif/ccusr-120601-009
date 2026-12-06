import { createServer } from 'node:net';
import { readFileSync } from 'node:fs';

const [endpoint, port = '0'] = process.argv.slice(2);
const panel = JSON.parse(readFileSync(new URL('fixtures/panel-map.json', import.meta.url)))[endpoint];
if (!panel) throw new Error('未知工位');
const setpoints = new Map(Object.entries(panel.controls));
const local = { boot: panel.boot, revision: panel.revision, position: panel.initial, serial: 0 };
const done = new Map();
let first = true;
const wire = readFileSync(new URL('fixtures/' + panel.trace, import.meta.url));

function response(message) {
  if (message.op === 'read') return { endpoint, ...local, applied: [...done.values()] };
  if (message.op === 'capture') {
    if (!Number.isInteger(message.offset) || !Number.isInteger(message.length) || message.offset < 0
        || message.length < 1 || message.offset + message.length > wire.length) return { rejected:'range' };
    return { endpoint, boot:local.boot, source:panel.trace, offset:message.offset,
             bytes:wire.subarray(message.offset, message.offset + message.length).toString('base64') };
  }
  const accepted = setpoints.get(message.op);
  if (!accepted || local.boot !== message.boot || !/^[a-z0-9-]{4,40}$/.test(message.job)
      || !accepted.includes(message.value)) return { rejected:'physical-parameter', boot:local.boot };
  const key = JSON.stringify([local.boot, message.job, message.op]);
  if (done.has(key)) {
    const existing = done.get(key);
    return existing.position === message.value ? existing : { rejected:'already-adopted', ...existing };
  }
  if (first && panel.first === 'boot-before-adoption') {
    local.boot += 1;
    local.position = panel.failsafe;
    local.serial = 0;
    done.clear();
    first = false;
    return undefined;
  }
  local.position = message.value;
  local.serial += 1;
  const adoption = { endpoint, boot:local.boot, position:local.position, serial:local.serial,
                     job:message.job, mode:message.op, time:Date.now() };
  done.set(key, adoption);
  if (first && panel.first === 'adopt-before-drop') {
    first = false;
    return undefined;
  }
  return adoption;
}

const server = createServer(socket => {
  socket.setEncoding('utf8');
  let input = '';
  socket.on('data', block => {
    input += block;
    if (input.length > 8192) return socket.destroy();
    if (!input.includes('\n')) return;
    let output;
    try { output = response(JSON.parse(input.split('\n', 1)[0])); }
    catch { output = { rejected:'malformed' }; }
    socket.end(output ? JSON.stringify(output) + '\n' : undefined);
  });
});
server.listen(Number(port), '127.0.0.1', () => console.log(server.address().port));
