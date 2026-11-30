/* KIZZY NINE (TJ's prompt format, revised 2026-11-29). Nine sections in a fixed order. Each section is a line of
   prose that tells the story, then ends with a GraphQL-style query: the diffusion spec for that section, one field
   per line, so no detail can be skimmed. The queries connect: the fields of WHO, SETTING, REASON, FACTS and OUTPUT
   are the inputs the Director uses to choose the lens and the method (still, motion, 3D/4D), and DIRECTOR's query is
   the answer key the frame is judged against. */
import { SECTIONS, DIRECTOR_INPUTS, MEDIA, STAR_KINDS, GUIDE, needsOf, validateFields } from './nine-schema.mjs';
/* The format itself lives in ./nine-schema.mjs, one definition for the writer, the linter, the generator UI and Jev. */
export { SECTIONS, DIRECTOR_INPUTS, MEDIA, STAR_KINDS, GUIDE };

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
  for (const [name] of SECTIONS) {
    const { text, query } = partsOf(spec?.[name]);
    if (name !== 'NEGATIVE' && !clean(text)) gaps.push(`${name}.text`);
    if (!Object.keys(query || {}).length) gaps.push(`${name}.query`);
  }
  /* The requirements come from the schema: adding a required field there makes the writer's gap list grow here. */
  const medium = field(spec, 'OUTPUT.medium') || 'still';
  for (const name of ['PRIMA_DONNA', 'DIRECTOR', 'OUTPUT']) {
    for (const k of needsOf(name, medium)) if (!field(spec, `${name}.${k}`)) gaps.push(`${name}.${k}`);
  }
  for (const k of needsOf('PHYSICS', medium)) if (!field(spec, `PHYSICS.${k}`)) gaps.push(`PHYSICS.${k}`);
  const bad = validateFields(Object.fromEntries(SECTIONS.map(([n]) => [n, Object.fromEntries(Object.entries(partsOf(spec?.[n]).query || {}).map(([k, v]) => [k, clean(v)]))])), { medium });
  for (const b of bad) if (!gaps.includes(b.path)) gaps.push(b.path);
  return [...new Set(gaps)];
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

export const sevenGuide = (pick = null) => `${GUIDE()}${pick?.recipe ? `\nStart from this lens recipe unless the queries argue against it, and say so in DIRECTOR.why: ${JSON.stringify({ lens: pick.id, method: pick.method, ...pick.recipe })}` : ''}`;
