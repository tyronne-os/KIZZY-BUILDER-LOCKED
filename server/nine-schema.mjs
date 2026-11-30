/* KIZZY NINE: the one definition of the prompt format (2026-11-29 CST, TJ's call: "once engineered correctly the testing
   is automated"). Nine sections in a fixed order, every field typed, with the values a field may hold and which fields are
   required for a still versus something that moves.

   Everything else in the repo reads this file instead of keeping its own copy of the field lists:
     - server/seven.mjs      SECTIONS, MEDIA, DIRECTOR_INPUTS, the guide the writer is given
     - server/mastergen.mjs  the writer's field list and standards
     - tools/bar-lint.mjs    what a saved prompt must contain, and what value is legal
     - web/kizzy-gen.js      the structured generator UI (GET /api/mastergen returns UI())
     - server/director.mjs   the question set Jev answers, mapped to the section whose fields it is judging
   A field added here appears in all of them. A field renamed here is renamed everywhere.

   Types:
     text     one or two plain sentences, or a short exact string
     number   a number, may carry a unit in the text ("2.0", "45")
     int      a whole number
     enum     one of the listed values
     box      "left,top,right,bottom" as fractions of the frame, 0 top-left to 1 bottom-right
     bool     yes / no
   need: 'always' (the prompt fails without it), 'still' or 'moving' (required only for that medium), or 'optional'
   (the default: wanted for a strong prompt, not a failed one). */

export const MEDIA = ['still', 'motion', '3d_turntable', '4d'];
export const STAR_KINDS = ['person', 'people', 'place', 'thing'];
export const MOVING = ['motion', '3d_turntable', '4d'];

const f = (name, type, help, extra = {}) => ({ name, type, help, need: 'optional', ...extra });

export const NINE = [
  {
    name: 'PRIMA_DONNA',
    what: 'The star of the shot and the purpose of the prompt. Everything else serves it; the frame is judged on whether it was featured correctly.',
    fields: [
      f('star', 'text', 'the one thing the shot is about, named plainly', { need: 'always' }),
      f('kind', 'enum', 'what the star is, which decides what Jev can fairly ask', { values: STAR_KINDS, need: 'always' }),
      f('purpose', 'text', 'what this prompt is for: a look, a cover, a test, a story beat', { need: 'always' }),
      f('must_read_as', 'text', 'the single impression a viewer must get'),
      f('featured_by', 'text', 'how the frame makes the star the subject: size, light, focus, placement'),
    ],
  },
  {
    name: 'WHO',
    what: 'The subject and the one action.',
    fields: [
      f('subject', 'text', 'who or what, in six words or fewer'),
      f('age', 'text', 'age or apparent age; skip for a place or thing'),
      f('look', 'text', 'face, build, distinguishing detail'),
      f('wardrobe', 'text', 'what is worn, fabric and cut'),
      f('expression', 'text', 'a micro-expression, not a mood word'),
      f('action', 'text', 'one action, present tense, with what the hands are doing'),
      f('shot_size', 'text', 'ECU, CU, MCU, MS, MWS, WS or EWS'),
      f('subject_count', 'text', 'how many people or objects are the subject, e.g. "two"'),
    ],
  },
  {
    name: 'SETTING',
    what: 'Where and when.',
    fields: [
      f('place', 'text', 'the room, street or landscape, named'),
      f('time_of_day', 'text', 'hour and quality of light, not just "day"'),
      f('weather', 'text', 'air, wind, rain, dust, or none'),
      f('foreground', 'text', 'what sits between the lens and the star'),
      f('background', 'text', 'what is behind, and how far'),
      f('light_available', 'text', 'the light that already exists in the space'),
      f('subject_distance_m', 'number', 'lens to star, in metres; decides the lens'),
    ],
  },
  {
    name: 'REASON',
    what: 'Why the shot exists.',
    fields: [
      f('feeling', 'text', 'the emotion the frame carries'),
      f('story_beat', 'text', 'what this frame does in the sequence'),
      f('first_look', 'text', 'the impression in the first half second'),
      f('emphasis', 'text', 'the one thing the eye lands on first'),
    ],
  },
  {
    name: 'FACTS',
    what: 'Details the model must keep.',
    fields: [
      f('hands', 'text', 'fingers, nails, grip, what they hold'),
      f('eyes', 'text', 'gaze direction, catch-light, iris detail'),
      f('hair', 'text', 'length, part, how the light catches it'),
      f('skin', 'text', 'pores, undertone, texture, marks'),
      f('fabric', 'text', 'weave, drape, wear, seams'),
      f('props', 'text', 'every object in the shot and where it is'),
      f('text_on_screen', 'text', 'any lettering, exact, or "none"'),
      f('colours', 'text', 'the palette by pigment or material, not by mood'),
    ],
  },
  {
    name: 'PHYSICS',
    what: 'Exactly where the star sits on the canvas, and its path when it moves.',
    fields: [
      f('frame_box', 'box', 'still: left,top,right,bottom as fractions of the frame', { need: 'still' }),
      f('size_of_frame', 'text', 'how much of the frame the star fills, as a fraction'),
      f('depth_plane', 'text', 'where it sits between foreground and background'),
      f('from', 'text', 'moving: where the star starts: box, or camera distance and pose', { need: 'moving' }),
      f('to', 'text', 'moving: where it ends: box, or camera distance and pose', { need: 'moving' }),
      f('path', 'text', 'moving: the route between them', { need: 'moving' }),
      f('timing', 'text', 'moving: when it moves, in seconds of the shot'),
      f('covers', 'text', 'moving: the space the move covers'),
      f('fine_detail', 'text', 'the smallest thing that must still be true on set'),
    ],
  },
  {
    name: 'DIRECTOR',
    what: 'The answer key: lens, light and method, chosen from the queries above. The frame is judged against this section.',
    fields: [
      f('camera', 'text', 'body, e.g. ARRI Alexa 35, Hasselblad 907X'),
      f('lens', 'text', 'lens family and focal length, e.g. Cooke S4 65 mm', { need: 'always' }),
      f('focal_mm', 'number', 'focal length in millimetres', { need: 'always' }),
      f('t_stop', 'number', 'aperture as a T-stop, e.g. 2.0', { need: 'always' }),
      f('focus', 'text', 'where focus sits and how the rest falls off'),
      f('shutter', 'text', 'shutter angle or exposure, e.g. 180°'),
      f('key', 'text', 'key light: direction, quality, height', { need: 'always' }),
      f('fill_ratio', 'text', 'key to fill, e.g. 3:1', { need: 'always' }),
      f('rim', 'text', 'rim or kicker, or none'),
      f('white_balance_k', 'int', 'white balance in kelvin'),
      f('grade', 'text', 'the grade or print emulation', { need: 'always' }),
      f('grain', 'text', 'grain or noise, or none'),
      f('movement', 'text', 'camera movement, or "locked off"'),
      f('method', 'enum', 'what produces the image; must match OUTPUT.medium', { values: MEDIA, need: 'always' }),
      f('why', 'text', 'which query fields decided the lens and the method', { need: 'always' }),
    ],
  },
  {
    name: 'OUTPUT',
    what: 'The shape of what comes back.',
    fields: [
      f('medium', 'enum', 'what is being made', { values: MEDIA, need: 'always' }),
      f('ratio', 'text', 'aspect ratio, e.g. 3:4, 16:9, 1:1'),
      f('seconds', 'number', 'length in seconds; Highclere shots are 10', { need: 'moving' }),
      f('fps', 'int', 'frames per second'),
      f('resolution', 'text', 'pixel size, or the model default'),
      f('seed', 'int', 'seed when the render must repeat, else 0'),
      f('audio', 'text', 'the sound that carries: ambience, effects, or none'),
    ],
  },
  {
    name: 'NEGATIVE',
    what: 'What must not appear. No banned word may sit in here either: the judge reads the whole prompt.',
    fields: [
      f('skin', 'text', 'what the skin must not do'),
      f('hands', 'text', 'the usual hand failures, named'),
      f('face', 'text', 'expression or feature that breaks it'),
      f('light', 'text', 'light that would be wrong for this shot'),
      f('text', 'text', 'lettering that must not appear'),
      f('other', 'text', 'anything else, one clause'),
    ],
  },
];

/* ---- derived, for the modules that used to hold their own copies ---- */

/** [name, what, [field names]] in canonical order: the shape server/seven.mjs has always exported. */
export const SECTIONS = NINE.map((s) => [s.name, s.what, s.fields.map((x) => x.name)]);

/** Which fields of the other sections the Director reads to choose lens and method. */
export const DIRECTOR_INPUTS = [
  'PRIMA_DONNA.kind', 'PRIMA_DONNA.purpose', 'PHYSICS.size_of_frame', 'PHYSICS.path', 'WHO.shot_size', 'WHO.action',
  'SETTING.subject_distance_m', 'SETTING.light_available', 'REASON.emphasis', 'REASON.feeling', 'OUTPUT.medium', 'OUTPUT.seconds',
];

export const section = (name) => NINE.find((s) => s.name === name) || null;
export const fieldSpec = (name, field) => section(name)?.fields.find((x) => x.name === field) || null;

/** Is this field required for this medium? */
export function needed(sectionName, fieldName, medium = 'still') {
  const x = fieldSpec(sectionName, fieldName);
  if (!x) return false;
  if (x.need === 'always') return true;
  if (x.need === 'still') return medium === 'still';
  if (x.need === 'moving') return MOVING.includes(medium);
  return false;
}

/** Every SECTION.field that must be filled for a prompt of this medium, in canonical order. */
export function requiredFor(medium = 'still') {
  return NINE.flatMap((s) => s.fields.filter((x) => needed(s.name, x.name, medium)).map((x) => `${s.name}.${x.name}`));
}

/** What a section must contain beyond its text: used by the linter and by the writer's brief. */
export function needsOf(sectionName, medium = 'still') {
  return (section(sectionName)?.fields || []).filter((x) => needed(sectionName, x.name, medium)).map((x) => x.name);
}

/** The browser's structure for the generator form: plain JSON, no functions. */
export function UI() {
  return {
    sections: NINE.map((s) => ({
      name: s.name,
      what: s.what,
      needsText: s.name !== 'NEGATIVE',
      fields: s.fields.map((x) => ({ name: x.name, type: x.type, help: x.help, need: x.need, values: x.values || null })),
    })),
    media: MEDIA,
    starKinds: STAR_KINDS,
  };
}

/** One line per problem. level 'hard' stops a prompt; 'soft' is worth a look. Used by tools/bar-lint.mjs. */
export function validateFields(fields, { medium = '', strictValues = true } = {}) {
  const out = [];
  const m = MEDIA.includes(medium) ? medium : 'still';
  const put = (path, problem, level = 'hard') => out.push({ path, problem, level });
  for (const s of NINE) {
    for (const x of s.fields) {
      const v = String(fields?.[s.name]?.[x.name] ?? '').trim();
      const must = needed(s.name, x.name, m);
      if (!v) { if (must) put(`${s.name}.${x.name}`, 'missing'); continue; }
      if (!must) continue; // a still may write "n/a" in the motion fields, and that is not a fault
      if (strictValues && x.values && !x.values.includes(v.toLowerCase())) put(`${s.name}.${x.name}`, `"${v}" is not one of ${x.values.join(', ')}`);
      if (x.type === 'int' && !/^-?\d+$/.test(v)) put(`${s.name}.${x.name}`, `"${v}" is not a whole number`, 'soft');
      if (x.type === 'number' && !/\d/.test(v)) put(`${s.name}.${x.name}`, `"${v}" has no number`, 'soft');
      if (x.type === 'box') {
        const nums = v.split(',').map((n) => Number(n.trim()));
        if (nums.length !== 4 || nums.some((n) => !Number.isFinite(n) || n < 0 || n > 1)) put(`${s.name}.${x.name}`, `"${v}" is not four fractions 0..1`);
        else if (nums[0] >= nums[2] || nums[1] >= nums[3]) put(`${s.name}.${x.name}`, '"left,top,right,bottom" leaves no box');
      }
    }
  }
  return out;
}

/** A written or saved prompt back into { SECTION: { text, fields } }. The one parser: the linter, the generator UI and
    the assembler all read the same way, so a prompt that parses here parses everywhere. */
export function parsePrompt(t) {
  const s = String(t || '');
  const out = {};
  const head = (n, from = 0) => { const m = s.slice(from).match(new RegExp(`^${n}:?(?=\\s|$)`, 'm')); return m ? from + m.index : -1; };
  const names = NINE.map((x) => x.name);
  for (let i = 0; i < names.length; i++) {
    const name = names[i];
    const at = head(name);
    if (at < 0) continue;
    const next = names.slice(i + 1).map((n) => head(n, at + 1)).filter((x) => x >= 0);
    const end = next.length ? Math.min(...next) : s.length;
    const chunk = s.slice(at, end);
    const q = chunk.search(new RegExp(`^query ${name}\\s*\\{`, 'm'));
    const text = (q >= 0 ? chunk.slice(0, q) : chunk).replace(new RegExp(`^${name}:?`), '').trim();
    const fields = {};
    if (q >= 0) {
      const close = chunk.indexOf('}', q);
      const body = chunk.slice(chunk.indexOf('{', q) + 1, close >= 0 ? close : chunk.length);
      for (const line of body.split('\n')) {
        const m = line.match(/^\s*([a-zA-Z_][\w]*)\s*:\s*"?([^"\n]*)"?,?\s*$/);
        if (m) fields[m[1]] = m[2].trim();
      }
    }
    out[name] = { text, fields };
  }
  return out;
}

/** The writer's brief, built from this file so it cannot drift from the linter. */
export const GUIDE = () => `KIZZY NINE, nine sections in this order: ${NINE.map((s) => s.name).join(', ')}.
Each section is one or two plain sentences, then a query block with one field per line:
query SECTION {
  field: "value"
}
Fields per section (a required field that is missing fails the prompt):
${NINE.map((s) => `- ${s.name} (${s.what})\n  ${s.fields.map((x) => `${x.name}${x.values ? ` [${x.values.join('|')}]` : ''}${x.need === 'always' ? '' : ` (${x.need} only)`}`).join(', ')}`).join('\n')}
PRIMA_DONNA.kind is exactly ${STAR_KINDS.join(', ')}; everything else serves the star.
OUTPUT.medium is exactly ${MEDIA.join(', ')}. A still must place the star with PHYSICS.frame_box; anything that moves must give PHYSICS.from, to and path.
DIRECTOR chooses lens and method from ${DIRECTOR_INPUTS.join(', ')}, says which of them decided it in DIRECTOR.why, and is exact enough to be the answer key a frame is judged against.`;
