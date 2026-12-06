import { createServer } from 'node:http';
import { readFileSync, appendFileSync } from 'node:fs';

const [endpoint, port = '0', journal] = process.argv.slice(2);
const desk = JSON.parse(readFileSync(new URL('fixtures/desk-map.json', import.meta.url)))[endpoint];
if (!desk) throw new Error('未知独立办理台');
const actual = new Map();
if (journal) {
  try {
    for (const line of readFileSync(journal,'utf8').split('\n').filter(Boolean)) {
      const entry = JSON.parse(line);
      if (entry.desk === endpoint) actual.set(entry.ref, entry);
    }
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

function receive(item) {
  if (typeof item.ref !== 'string' || !/^[a-z0-9-]{4,40}$/.test(item.ref)) throw new Error('缺少现场流水号');
  if (desk.identities.some(key => typeof item[key] !== 'string' || item[key].length === 0)
      || desk.quantities.some(key => !Number.isFinite(item[key])) || item[desk.route[0]] !== desk.route[1]) {
    throw new Error('现场收件口或凭据字段不符');
  }
  if (desk.interval.length) {
    const [first,last] = desk.interval;
    if (!(Number.isFinite(item[first]) && Number.isFinite(item[last]) && item[first] < item[last])) {
      throw new Error('有效范围需有独立上下界');
    }
  }
  const entry = { ref:item.ref, desk:endpoint, observed_at:Date.now(), item };
  const old = actual.get(item.ref);
  if (old) return { ...old, duplicate:true, conflict: JSON.stringify(old.item) !== JSON.stringify(item) };
  if (journal) appendFileSync(journal, JSON.stringify(entry) + '\n', 'utf8');
  actual.set(item.ref, entry);
  return entry;
}

const server = createServer(async (req,res) => {
  let view;
  try {
    if (req.method === 'POST' && req.url === desk.path) {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      view = receive(JSON.parse(Buffer.concat(chunks)));
      if (view.conflict) res.statusCode = 409;
    } else if (req.method === 'GET' && req.url === desk.path) {
      view = [...actual.values()];
    } else if (req.method === 'GET' && req.url.startsWith(desk.path + '/')) {
      view = actual.get(req.url.slice(desk.path.length + 1));
      if (!view) res.statusCode = 404;
    } else res.statusCode = 404;
  } catch { res.statusCode = 422; }
  res.setHeader('content-type','application/json');
  res.end(JSON.stringify(view ?? {}));
});
server.listen(Number(port),'127.0.0.1',() => console.log(server.address().port));
