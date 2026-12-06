/* Llama Cargo against a stand-in registry on this machine: nothing leaves it (2026-11-30 CST). */
import http from 'node:http'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
let failed = 0; const check = (n, ok) => { console.log(`${ok ? 'pass' : 'FAIL'}  ${n}`); if (!ok) failed++; };
const model = crypto.randomBytes(300000), lic = Buffer.from('Apache');
const dig = (b) => 'sha256:' + crypto.createHash('sha256').update(b).digest('hex');
let corrupt = false; const ranges = [];
const srv = http.createServer((req, res) => {
  if (req.url === '/v2/library/tiny/manifests/1b') return res.end(JSON.stringify({ layers: [{ mediaType: 'application/vnd.ollama.image.model', digest: dig(model), size: model.length }, { mediaType: 'application/vnd.ollama.image.license', digest: dig(lic), size: lic.length }] }));
  const b = req.url.endsWith(dig(model)) ? model : req.url.endsWith(dig(lic)) ? lic : null;
  if (!b) { res.writeHead(404); return res.end(); }
  const from = Number(/bytes=(\d+)-/.exec(req.headers.range || '')?.[1] || 0);
  if (from) ranges.push(from);
  res.writeHead(from ? 206 : 200);
  res.end(corrupt && b === model ? Buffer.alloc(b.length - from, 1) : b.subarray(from));
});
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
const tool = path.resolve(import.meta.dirname, '..', 'llama-cargo.py');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cargo-'));
const run = (...args) => new Promise((ok) => execFile('python3', [tool, ...args, '--to', dir], { env: { ...process.env, CARGO_REGISTRY: `http://127.0.0.1:${srv.address().port}` } }, (e, out, err) => ok({ code: e?.code || 0, out: out + err })));
const file = path.join(dir, 'tiny_1b', 'model.gguf');

check('weigh downloads nothing', (await run('weigh', 'tiny:1b')).out.includes('GB') && !fs.existsSync(file));
check('ship without YES downloads nothing', (await run('ship', 'tiny:1b')).code !== 0 && !fs.existsSync(file));
corrupt = true;
check('a wrong checksum is refused and not left behind', (await run('ship', 'tiny:1b', '--yes')).code !== 0 && !fs.existsSync(file) && !fs.existsSync(file + '.part'));
corrupt = false;
fs.writeFileSync(file + '.part', model.subarray(0, 100000));
check('a partial download resumes where it stopped', (await run('ship', 'tiny:1b', '--yes')).code === 0 && ranges.includes(100000) && fs.readFileSync(file).equals(model));
check('verify passes on a good drive', (await run('verify')).code === 0);
fs.appendFileSync(file, 'x');
check('verify catches a damaged file', (await run('verify')).code === 1);
check('a name that climbs out of the drive is refused', (await run('ship', '../../etc:1', '--yes')).code !== 0);
srv.close();
process.exit(failed ? 1 : 0);
