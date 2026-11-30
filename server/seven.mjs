/* KIZZY SEVEN (TJ's prompt format, revised 2026-11-29). Seven sections in a fixed order. Each section is a line of
   prose that tells the story, then ends with a GraphQL-style query: the diffusion spec for that section, one field
   per line, so no detail can be skimmed. The queries connect: the fields of WHO, SETTING, REASON, FACTS and OUTPUT
   are the inputs the Director uses to choose the lens and the method (still, motion, 3D/4D), and DIRECTOR's query is
   the answer key the frame is judged against. */
export const SECTIONS = [
  /* PRIMA_DONNA (TJ, from the opera's "first lady"): the star of the shot, a person, people, place or thing, and the
     purpose of the prompt. Everything else serves it, and the frame is judged on whether it was featured correctly. */
  ['PRIMA_DONNA', 'The star of the shot and the purpose of the prompt.', ['star', 'kind', 'purpose', 'must_read_as', 'featured_by']],
  ['WHO', 'The subject and the one action.', ['subject', 'age', 'look', 'wardrobe', 'expression', 'action', 'shot_size', 'subject_count']],
  ['SETTING', 'Where and when.', ['place', 'time_of_day', 'weather', 'foreground', 'background', 'light_available', 'subject_distance_m']],
  ['REASON', 'Why the shot exists.', ['feeling', 'story_beat', 'first_look', 'emphasis']],
  ['FACTS', 'Details the model must keep.', ['hands', 'eyes', 'hair', 'skin', 'fabric', 'props', 'text_on_screen', 'colours']],
  /* PHYSICS: exactly where the star sits on the canvas. Still: its box as fractions of the frame (0 top-left to 1
     bottom-right). Video: where it starts, where it ends, the path and timing, and the space it covers. */
  ['PHYSICS', 'Exact placement on the canvas, and its path in motion.', ['frame_box', 'size_of_frame', 'depth_plane', 'from', 'to', 'path', 'timing', 'covers', 'fine_detail']],
  ['DIRECTOR', 'The answer key, chosen from the queries above.', ['camera', 'lens', 'focal_mm', 't_stop', 'focus', 'shutter', 'key', 'fill_ratio', 'rim', 'white_balance_k', 'grade', 'grain', 'movement', 'method', 'why']],
  ['OUTPUT', 'The shape of what comes back.', ['medium', 'ratio', 'seconds', 'fps', 'resolution', 'seed', 'audio']],
  ['NEGATIVE', 'What must not appear.', ['skin', 'hands', 'face', 'light', 'text', 'other']],
];
/* Which fields of the other sections the Director reads to choose lens and method. */
export const DIRECTOR_INPUTS = ['PRIMA_DONNA.kind', 'PRIMA_DONNA.purpose', 'PHYSICS.size_of_frame', 'PHYSICS.path', 'WHO.shot_size', 'WHO.action', 'SETTING.subject_distance_m', 'SETTING.light_available', 'REASON.emphasis', 'REASON.feeling', 'OUTPUT.medium', 'OUTPUT.seconds'];
export const MEDIA = ['still', 'motion', '3d_turntable', '4d'];

const clean = (v) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').replace(/[{}"]/g, '').trim();
/* A section may arrive as { text, query } (this format) or a plain object of fields (the first draft). */
const partsOf = (v) => (v && typeof v === 'object' && ('query' in v || 'text' in v) ? { text: v.text, query: v.query || {} } : typeof v === 'object' && v ? { text: '', query: v } : { text: v, query: {} });

export function sevenText(spec) {
  return SECTIONS.map(([name]) => {
    const { text, query } = partsOf(spec?.[name]);
    const rows = Object.entries(query || {}).filter(([, x]) => clean(x));
    return `${name}: ${clean(text)}\nquery ${name} {\n${rows.map(([k, x]) => `  ${clean(k)}: "${clean(x)}"`).join('\n')}\n}`;
  }).join('\n\n');
}
/* A written or saved prompt in canonical shape: no stray heading, and every section opens with "NAME: ". sevenText
   already writes that; a writer answering in plain text often drops the colon, and THE BAR should judge one format. */
export function normalizeNine(text) {
  let s = String(text || '').replace(/\r/g, '').replace(/^KIZZY NINE\s*$/gim, '').trim();
  for (const [n] of SECTIONS) s = s.replace(new RegExp(`^${n}[ \\t]*\\n(?=\\S)`, 'gm'), `${n}: `);
  /* A writer's near-synonym for the medium becomes the one word the format and the judge use. */
  const medium = (v) => (/^(still|photo|photograph|image|picture|frame)$/i.test(v.trim()) ? 'still' : /^(motion|video|footage|clip|film)$/i.test(v.trim()) ? 'motion' : v);
  s = s.replace(/(medium\s*:\s*")([^"]*)(")/g, (m, a, v, b) => a + medium(v) + b);
  return s.replace(/\n{3,}/g, '\n\n').trim();
}

const field = (spec, path) => { const [s, f] = path.split('.'); return clean(partsOf(spec?.[s]).query?.[f]); };
/* The star's kind, read from a finished prompt (saved, streamed, or pasted). Jev's question set depends on it: asking a
   cup whether the person looks alive is a question it can only fail. Empty when the prompt has no kind yet. */
export function starKind(text) {
  const m = /query PRIMA_DONNA\s*\{[\s\S]*?kind\s*:\s*"([^"]+)"/i.exec(String(text || ''));
  return m ? m[1].trim().toLowerCase() : '';
}
export function sevenGaps(spec) {
  const gaps = [];
  for (const [name] of SECTIONS) { const { text, query } = partsOf(spec?.[name]); if (name !== 'NEGATIVE' && !clean(text)) gaps.push(`${name}.text`); if (!Object.keys(query || {}).length) gaps.push(`${name}.query`); }
  for (const k of ['lens', 'focal_mm', 't_stop', 'key', 'fill_ratio', 'grade', 'method']) if (!field(spec, `DIRECTOR.${k}`)) gaps.push(`DIRECTOR.${k}`);
  for (const k of ['star', 'kind', 'purpose']) if (!field(spec, `PRIMA_DONNA.${k}`)) gaps.push(`PRIMA_DONNA.${k}`);
  if (!['person', 'people', 'place', 'thing'].includes(field(spec, 'PRIMA_DONNA.kind'))) gaps.push('PRIMA_DONNA.kind');
  const medium = field(spec, 'OUTPUT.medium');
  if (medium === 'still' && !/\d/.test(field(spec, 'PHYSICS.frame_box'))) gaps.push('PHYSICS.frame_box');
  if (medium && medium !== 'still') for (const k of ['from', 'to', 'path']) if (!field(spec, `PHYSICS.${k}`)) gaps.push(`PHYSICS.${k}`);
  if (!MEDIA.includes(field(spec, 'OUTPUT.medium'))) gaps.push('OUTPUT.medium');
  return gaps;
}

/* The Director's choice, made from the other queries. Returns a recipe id and the method; a starting point the
   Director may override with a reason. */
export function chooseLens(spec, recipes = {}) {
  const size = `${field(spec, 'WHO.shot_size')} ${field(spec, 'PHYSICS.size_of_frame')}`.toLowerCase(), light = field(spec, 'SETTING.light_available').toLowerCase();
  const dist = Number(field(spec, 'SETTING.subject_distance_m')) || 0, medium = field(spec, 'OUTPUT.medium') || 'still';
  const feel = `${field(spec, 'REASON.feeling')} ${field(spec, 'REASON.emphasis')} ${field(spec, 'PRIMA_DONNA.purpose')} ${field(spec, 'PRIMA_DONNA.kind') === 'place' ? 'wide' : ''}`.toLowerCase();
  let id = 'arri_signature';
  if (/night|low|dark|neon|candle/.test(light)) id = 'master_prime';
  else if (/wide|establish|landscape|epic/.test(`${size} ${feel}`) || dist > 4) id = 'anamorphic';
  else if (/period|vintage|nostalg|memory/.test(feel)) id = 'cooke_panchro';
  else if (/beauty|cover/.test(`${size} ${feel}`)) id = 'mf_110';
  else if (/close|portrait|intimate|face/.test(`${size} ${feel}`) && medium === 'still') id = 'hasselblad_80';
  else if (/close|portrait|intimate|face/.test(`${size} ${feel}`)) id = 'cooke_s4';
  const method = medium === 'still' ? 'still: one decisive frame, no motion words' : medium === 'motion' ? 'motion: camera move and subject action across the seconds' : `${medium}: subject centred, even light, neutral background for reconstruction`;
  return { id, method, recipe: recipes[id] || null };
}

export const sevenGuide = (pick = null) => `Write the prompt as KIZZY SEVEN JSON. Keys in this order: ${SECTIONS.map(([n]) => n).join(', ')}. Each key holds {"text": one or two plain sentences, "query": {field: value}}.
Query fields per section:
${SECTIONS.map(([n, what, f]) => `- ${n} (${what}): ${f.join(', ')}`).join('\n')}
OUTPUT.medium is one of ${MEDIA.join(', ')}. PRIMA_DONNA.kind is person, people, place or thing; everything else serves the star. PHYSICS places the star exactly: for a still, frame_box as "left,top,right,bottom" fractions of the frame; for motion, from, to, path, timing and the space it covers.
DIRECTOR chooses lens and method from ${DIRECTOR_INPUTS.join(', ')}; DIRECTOR.why says which of those decided it. Every DIRECTOR value must be exact and physically consistent: it is the answer key the frame is judged against.${pick?.recipe ? `\nStart from this lens recipe unless the queries argue against it, and say so in DIRECTOR.why: ${JSON.stringify({ lens: pick.id, method: pick.method, ...pick.recipe })}` : ''}`;
