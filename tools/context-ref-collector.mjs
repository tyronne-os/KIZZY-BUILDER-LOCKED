#!/usr/bin/env node
/* Context Reference Collector (TJ, 2026-11-30 CST)
   Assembles 3-5 image refs + YouTube URLs with transcripts as training data
   for the Kizzy lens-driven framework. Output: docs/training/context-refs/

   Usage:
     node tools/context-ref-collector.mjs                   # list saved refs
     node tools/context-ref-collector.mjs add <json-file>   # add a ref pack
     node tools/context-ref-collector.mjs fetch <youtube-url>  # fetch transcript
*/

import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const REFS_DIR = path.join(ROOT, 'docs', 'training', 'context-refs');
const INDEX_FILE = path.join(REFS_DIR, 'index.json');

fs.mkdirSync(REFS_DIR, { recursive: true });

function loadIndex() {
  try { return JSON.parse(fs.readFileSync(INDEX_FILE, 'utf8')); }
  catch { return { created: new Date().toISOString(), packs: [] }; }
}

function saveIndex(idx) {
  fs.writeFileSync(INDEX_FILE, JSON.stringify(idx, null, 2));
}

/* Fetch YouTube transcript via yt-dlp (if installed).
   Falls back to a stub so the pack can be saved with a note. */
async function fetchTranscript(url) {
  try {
    const out = execSync(
      `yt-dlp --skip-download --write-auto-sub --sub-format vtt --sub-langs en --output /tmp/kizzy-ref-%(id)s.%(ext)s "${url}" 2>&1`,
      { timeout: 30000 }
    ).toString();
    // Find the written .vtt file
    const match = out.match(/Writing video subtitles to: (.+\.vtt)/);
    if (match) {
      const raw = fs.readFileSync(match[1].trim(), 'utf8');
      // Strip VTT timing lines and dedup
      const lines = raw.split('\n')
        .filter(l => l && !l.startsWith('WEBVTT') && !l.match(/^\d{2}:\d{2}/) && !l.match(/^NOTE/))
        .map(l => l.trim()).filter(Boolean);
      const deduped = lines.filter((l, i) => lines.indexOf(l) === i);
      return deduped.join(' ').slice(0, 8000);
    }
    return '[transcript not found in yt-dlp output]';
  } catch (e) {
    return `[yt-dlp not available or failed: ${e.message.slice(0, 100)}]`;
  }
}

/* A ref pack has:
   {
     id: "ref-001",
     at: ISO timestamp,
     lens_coverage: ["KZ-L001", ...],
     generation_types: ["portrait_intimate", ...],
     videos: [{ url, title, channel, topic, summary, transcript }],
     images: [{ url, source, description, lens_ref }],
     training_note: "one-line about how this pack is used"
   }
*/

const [,, cmd, ...args] = process.argv;

if (!cmd || cmd === 'list') {
  const idx = loadIndex();
  if (!idx.packs.length) { console.log('No context-ref packs saved yet.'); process.exit(0); }
  for (const p of idx.packs) {
    console.log(`${p.id}  ${p.at}  lenses: ${(p.lens_coverage || []).join(', ')}  videos: ${p.video_count}  images: ${p.image_count}`);
  }
  process.exit(0);
}

if (cmd === 'fetch') {
  const url = args[0];
  if (!url) { console.error('Usage: context-ref-collector.mjs fetch <youtube-url>'); process.exit(1); }
  console.log(`Fetching transcript for ${url}…`);
  const t = await fetchTranscript(url);
  console.log(t.slice(0, 2000));
  process.exit(0);
}

if (cmd === 'add') {
  const file = args[0];
  if (!file) { console.error('Usage: context-ref-collector.mjs add <json-file>'); process.exit(1); }
  const pack = JSON.parse(fs.readFileSync(file, 'utf8'));
  const idx = loadIndex();
  const id = `ref-${String(idx.packs.length + 1).padStart(3, '0')}`;
  pack.id = id;
  pack.at = new Date().toISOString();

  // Fetch transcripts for any video missing one
  for (const v of (pack.videos || [])) {
    if (!v.transcript || v.transcript.startsWith('[')) {
      console.log(`  Fetching transcript: ${v.url}`);
      v.transcript = await fetchTranscript(v.url);
    }
  }

  const outFile = path.join(REFS_DIR, `${id}.json`);
  fs.writeFileSync(outFile, JSON.stringify(pack, null, 2));
  idx.packs.push({ id, at: pack.at, lens_coverage: pack.lens_coverage || [], video_count: (pack.videos || []).length, image_count: (pack.images || []).length });
  saveIndex(idx);
  console.log(`Saved: ${outFile}`);
  process.exit(0);
}

console.error(`Unknown command: ${cmd}`);
process.exit(1);
