/* KIZZY SEVEN (TJ's prompt format, 2026-11-29). Every Highclere prompt is seven sections in a fixed order. Prose
   sections tell the story; brace sections are field lists, like a GraphQL query, so a lazy model cannot skim past a
   detail: each fact is its own line. DIRECTOR is the answer key: Jev and THE BAR judge the frame against it.
   OUTPUT carries the shape, including a 3D asset for Kizzy 3D (TRELLIS.2) later. */
export const SECTIONS = [
  ['WHO', 'prose', 'The subject: who or what, age and look, wardrobe or material, expression, the one action.'],
  ['SETTING', 'prose', 'Where and when: place, set texture, foreground element, background separation, time of day, weather.'],
  ['REASON', 'prose', 'Why this shot exists: the feeling, the story beat, what the viewer must notice first.'],
  ['FACTS', 'fields', 'Hard details the model must not lose, one per line: subject_count, hands, eyes, hair, skin, fabric, props, text_on_screen, colours.'],
  ['DIRECTOR', 'fields', 'The answer key: camera, lens, focal_mm, t_stop, focus, shutter, key, fill_ratio, rim, white_balance_k, grade, grain, movement.'],
  ['OUTPUT', 'fields', 'ratio, seconds, fps, resolution, seed, audio, asset (2d | 3d_turntable for Kizzy 3D).'],
  ['NEGATIVE', 'fields', 'What must not appear, one per line: plastic skin, extra fingers, warped text, oversharpening, HDR halos, and the shot-specific ones.'],
];
const clean = (v) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').replace(/[{}]/g, '').trim();
/* spec: { WHO: 'text', ..., FACTS: {key: value}, ... } -> the text Highclere receives. */
export function sevenText(spec) {
  return SECTIONS.map(([name, kind]) => {
    const v = spec?.[name];
    if (kind === 'prose') return `${name}: ${clean(v)}`;
    const rows = Object.entries(v && typeof v === 'object' ? v : {}).filter(([, x]) => clean(x));
    return `${name} {\n${rows.map(([k, x]) => `  ${clean(k)}: ${clean(x)}`).join('\n')}\n}`;
  }).join('\n');
}
/* What is missing: empty prose, or required answer-key fields. */
export function sevenGaps(spec) {
  const gaps = [];
  for (const [name, kind] of SECTIONS) {
    const v = spec?.[name];
    if (kind === 'prose' ? !clean(v) : !v || !Object.keys(v).length) gaps.push(name);
  }
  for (const k of ['lens', 'focal_mm', 't_stop', 'key', 'fill_ratio', 'grade']) if (!clean(spec?.DIRECTOR?.[k])) gaps.push(`DIRECTOR.${k}`);
  return gaps;
}
export const sevenGuide = () => `Write the prompt as KIZZY SEVEN JSON with exactly these keys in this order:\n${SECTIONS.map(([n, k, what]) => `- ${n} (${k === 'prose' ? 'one or two plain sentences' : 'object of short field: value pairs'}): ${what}`).join('\n')}\nDIRECTOR is the answer key the frame is judged against, so every value must be exact and physically consistent.`;
