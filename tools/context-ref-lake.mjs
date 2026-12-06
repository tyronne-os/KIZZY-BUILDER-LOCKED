#!/usr/bin/env node
/* Context Ref Lake Builder (TJ, 2026-11-30 CST)
   Reads all ref packs from docs/training/context-refs/ and concatenates
   their data into one lake entry per lens: "[Lens Name] Context Ref"
   Output: docs/training/lake/ — one .json per lens, plus lake-index.json

   Usage: node tools/context-ref-lake.mjs [--dry-run]
*/

import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const REFS_DIR = path.join(ROOT, 'docs', 'training', 'context-refs');
const LAKE_DIR = path.join(ROOT, 'docs', 'training', 'lake');
const LENS_INV = path.join(ROOT, 'web', 'kv-lens-inventory.json');
const MASTER_IDX = path.join(ROOT, 'web', 'kv-master-index.json');

const dry = process.argv.includes('--dry-run');
if (!dry) fs.mkdirSync(LAKE_DIR, { recursive: true });

/* Load lens inventory to get canonical names */
const inv = JSON.parse(fs.readFileSync(LENS_INV, 'utf8'));
const masterIdx = JSON.parse(fs.readFileSync(MASTER_IDX, 'utf8'));

/* Map lens id → { item_no, name, generation_type, focal_mm, dp_voice } */
const lensMap = {};
for (const l of inv.lenses) {
  lensMap[l.id] = {
    id: l.id,
    item_no: masterIdx.items.find(i => i.id === l.id)?.item_no || null,
    name: l.name,
    generation_type: l.generation_type,
    focal_mm: l.focal_mm,
    t_stop_max: l.t_stop_max,
    grade_match: l.grade_match,
    light_match: l.light_match,
    dp_voice: l.dp_voice,
  };
}

/* Read all ref packs */
const idxFile = path.join(REFS_DIR, 'index.json');
if (!fs.existsSync(idxFile)) {
  console.log('No ref packs found. Run context-ref-collector.mjs add <pack.json> first.');
  process.exit(0);
}
const idx = JSON.parse(fs.readFileSync(idxFile, 'utf8'));
const packs = idx.packs.map(p => {
  try { return JSON.parse(fs.readFileSync(path.join(REFS_DIR, `${p.id}.json`), 'utf8')); }
  catch { return null; }
}).filter(Boolean);

if (!packs.length) {
  console.log('No ref pack files found. Add packs first.');
  process.exit(0);
}

/* Group by lens — one lake entry per lens id */
const byLens = {};
for (const pack of packs) {
  for (const lensId of (pack.lens_coverage || [])) {
    if (!byLens[lensId]) byLens[lensId] = { packs: [], videos: [], images: [] };
    byLens[lensId].packs.push(pack.id);
    for (const v of (pack.videos || [])) byLens[lensId].videos.push(v);
    for (const img of (pack.images || [])) {
      if (!img.lens_ref || img.lens_ref === lensId) byLens[lensId].images.push(img);
    }
  }
}

/* Build lake entries */
const lakeIndex = { built_at: new Date().toISOString(), entries: [] };

for (const [lensId, data] of Object.entries(byLens)) {
  const lens = lensMap[lensId];
  if (!lens) { console.warn(`  Unknown lens id: ${lensId}, skipping.`); continue; }

  /* Lake key: "[Lens Name] Context Ref" */
  const lakeKey = `${lens.name} Context Ref`;
  const lakeFile = path.join(LAKE_DIR, `${lensId}-context-ref.json`);

  /* Concatenated transcript text for all videos */
  const transcriptBlock = data.videos
    .filter(v => v.transcript && !v.transcript.startsWith('['))
    .map(v => `### ${v.title} (${v.channel})\nURL: ${v.url}\n\n${v.transcript}`)
    .join('\n\n---\n\n');

  const entry = {
    lake_key: lakeKey,
    lens_id: lensId,
    item_no: lens.item_no,
    lens_name: lens.name,
    generation_type: lens.generation_type,
    focal_mm: lens.focal_mm,
    t_stop_max: lens.t_stop_max,
    grade_match: lens.grade_match,
    light_match: lens.light_match,
    dp_voice: lens.dp_voice,
    built_at: new Date().toISOString(),
    source_packs: data.packs,
    video_count: data.videos.length,
    image_count: data.images.length,
    videos: data.videos.map(v => ({ url: v.url, title: v.title, channel: v.channel, topic: v.topic, summary: v.summary })),
    images: data.images.map(img => ({ url: img.url, source: img.source, description: img.description })),
    /* Full concatenated text — the "lake" itself */
    transcript_concat: transcriptBlock || '[no transcripts available yet]',
    /* One paragraph context summary for injection into prompts */
    context_summary: buildContextSummary(lens, data),
  };

  if (dry) {
    console.log(`[dry] Would write: ${lakeFile}`);
    console.log(`  lake_key: "${lakeKey}"`);
    console.log(`  videos: ${entry.video_count}, images: ${entry.image_count}`);
  } else {
    fs.writeFileSync(lakeFile, JSON.stringify(entry, null, 2));
    console.log(`Written: ${lakeFile}  (key: "${lakeKey}")`);
  }

  lakeIndex.entries.push({ lake_key: lakeKey, lens_id: lensId, item_no: lens.item_no, file: `${lensId}-context-ref.json`, video_count: entry.video_count, image_count: entry.image_count });
}

if (!dry) {
  fs.writeFileSync(path.join(LAKE_DIR, 'lake-index.json'), JSON.stringify(lakeIndex, null, 2));
  console.log(`\nLake index: ${path.join(LAKE_DIR, 'lake-index.json')}`);
  console.log(`Total entries: ${lakeIndex.entries.length}`);
}

function buildContextSummary(lens, data) {
  const videoTitles = data.videos.slice(0, 3).map(v => `"${v.title}"`).join(', ');
  const imgCount = data.images.length;
  return `${lens.name} (${lens.generation_type}): ${lens.dp_voice?.philosophy?.slice(0, 120) || ''}. ` +
    `Context refs collected from ${data.videos.length} DP breakdown video(s)${videoTitles ? ` (${videoTitles})` : ''} ` +
    `and ${imgCount} reference image(s). Grade: ${lens.grade_match}. Light: ${lens.light_match}.`;
}
