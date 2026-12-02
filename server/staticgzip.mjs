// Compress static files once and keep them in memory, keyed by path + mtime + size.
// Serves gzip to clients that ask for it, and an ETag so repeat loads answer 304.
import fsp from 'node:fs/promises';
import zlib from 'node:zlib';
import crypto from 'node:crypto';

const CACHE = new Map(); // abs -> { key, buf, gz, etag }
const COMPRESSIBLE = new Set(['.html', '.js', '.css', '.json', '.svg', '.txt', '.mjs']);
const MAX_KEEP = 400;

export function isCompressible(abs) {
  const i = String(abs).lastIndexOf('.');
  return i > -1 && COMPRESSIBLE.has(String(abs).slice(i).toLowerCase());
}

export async function load(abs) {
  const st = await fsp.stat(abs);
  const key = st.mtimeMs + ':' + st.size;
  const hit = CACHE.get(abs);
  if (hit && hit.key === key) return hit;
  const buf = await fsp.readFile(abs);
  const etag = 'W/"' + crypto.createHash('sha1').update(key).update(String(buf.length)).digest('base64url') + '"';
  let gz = null;
  if (isCompressible(abs) && buf.length > 512) {
    try { gz = zlib.gzipSync(buf, { level: 6 }); } catch { gz = null; }
  }
  const entry = { key, buf, gz, etag };
  CACHE.set(abs, entry);
  if (CACHE.size > MAX_KEEP) {
    const first = CACHE.keys().next().value;
    if (first && first !== abs) CACHE.delete(first);
  }
  return entry;
}

export function send({ res, req, abs, mime, cacheControl = 'no-cache' }) {
  return load(abs).then((entry) => {
    const inm = req && req.headers && req.headers['if-none-match'];
    const headers = {
      'content-type': mime || 'application/octet-stream',
      'cache-control': cacheControl,
      etag: entry.etag,
      vary: 'accept-encoding',
    };
    if (inm && inm === entry.etag) {
      res.writeHead(304, headers);
      res.end();
      return true;
    }
    const gzOk = entry.gz && /\bgzip\b/.test(String((req && req.headers && req.headers['accept-encoding']) || ''));
    if (gzOk) {
      headers['content-encoding'] = 'gzip';
      headers['content-length'] = entry.gz.length;
      res.writeHead(200, headers);
      res.end(entry.gz);
    } else {
      headers['content-length'] = entry.buf.length;
      res.writeHead(200, headers);
      res.end(entry.buf);
    }
    return true;
  });
}
