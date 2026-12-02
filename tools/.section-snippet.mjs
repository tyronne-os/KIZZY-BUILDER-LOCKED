/* TJ, 2026-12-02 CST: "whenever a section of code is completed". Ashley hears it through the CLI: `mzpi section <project> <WO> [station] [--note "what"]`.
   She runs that station's checks herself, writes a dated line (Central time) into the project's SECTIONS.md and the ledger, and says the next station on LINE.
   It never blocks an agent and never edits the spec. A station that has not passed is reported as not completed. */
export function sectionDone(p, n, stationArg, { note: why = '', run = runShell } = {}) {
  const o = p.orders.find((x) => x.n === n);
  if (!o) throw new Error(`No WO-${n} in ${p.name}.`);
  const l0 = ledger(p);
  const station = stationArg || LINE.find((st) => st !== 'shipped' && !o.index.filter((r) => r.role === st).every((r) => l0.results?.[r.id]?.ok)) || 'shipped';
  if (!LINE.includes(station)) throw new Error(`No station "${station}". Stations: ${LINE.join(' > ')}`);
  const items = o.index.filter((r) => r.role === station);
  const rows = items.length ? check(p, { only: n, run }).filter((r) => items.some((i) => i.id === r.id)) : [];
  const failing = rows.filter((r) => !r.ok).map((r) => r.id);
  const when = central();
  const completed = !failing.length;
  const next = LINE[LINE.indexOf(station) + 1] || 'nothing left';
  const file = path.join(p.dir, 'SECTIONS.md');
  const line = `- ${when} CST  WO-${n}  ${station}  ${completed ? `completed (${rows.length ? rows.map((r) => r.id).join(', ') + ' pass' : 'no items in this station'})` : `NOT completed (${failing.join(', ')} failing)`}${why ? `  ${why}` : ''}  next: ${completed ? next : station}`;
  if (!fs.existsSync(file)) fs.writeFileSync(file, `# ${p.name}: sections as they are completed\n\nWritten by Ashley from \`mzpi section\`; newest at the end.\n\n`);
  fs.appendFileSync(file, `${line}\n`);
  const l = ledger(p);
  l.sections = [...(l.sections || []), { at: when, wo: n, station, completed, failing, next: completed ? next : station, note: why }];
  note(l, `WO-${n} ${station} ${completed ? 'completed' : `not completed (${failing.join(', ')})`}${why ? `: ${why}` : ''}`);
  writeJson(p.ledgerFile, l);
  return { station, completed, failing, next: completed ? next : station, line, file };
}

