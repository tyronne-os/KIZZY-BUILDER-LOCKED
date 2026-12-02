import fs from 'node:fs';
const [file, oldF, newF] = process.argv.slice(2);
const src = fs.readFileSync(file, 'utf8');
const old = fs.readFileSync(oldF, 'utf8');
const neu = fs.readFileSync(newF, 'utf8');
const n = src.split(old).length - 1;
if (n !== 1) { console.error('occurrences:', n); process.exit(1); }
fs.writeFileSync(file, src.replace(old, neu));
console.log('patched', file);
