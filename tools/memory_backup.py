#!/usr/bin/env python3
"""Back up Kizzy's memory LOCALLY, or bring it back.

NOTE 2026-12-05: Hugging Face is switched off until TJ pays the account.
The old version uploaded to a private HF dataset (AIBRUH/kizzy-memory) and
threw `huggingface_hub.errors.OfflineModeIsEnabled` every 15 minutes.
That code is removed. Nothing here touches the network.

  python3 tools/memory_backup.py            copy what changed into data/backups/memory/<stamp>/
  python3 tools/memory_backup.py --restore DIR   keep a copy of the newest local backup in DIR
"""
import pathlib, sys, shutil, datetime, glob

ROOT = pathlib.Path(__file__).resolve().parent.parent
DEST = ROOT / 'data' / 'backups' / 'memory'
# What makes her *her*. No settings and no keys.
INCLUDE = ['data/neocortex.json', 'data/neocortex-sources/**', 'data/voices-gallery/**', 'data/chats/**',
           'data/session-state.json', 'skills/persona/**', 'skills/kizzy-modes/**', 'skills/kizzy-examples.md',
           'kizzy_voice/**', 'Kizzy.Modelfile']


def newest_backup():
    if not DEST.exists():
        return None
    runs = sorted([p for p in DEST.iterdir() if p.is_dir()])
    return runs[-1] if runs else None


if len(sys.argv) > 2 and sys.argv[1] == '--restore':
    src = newest_backup()
    if not src:
        sys.exit('no local backup to restore')
    target = pathlib.Path(sys.argv[2])
    target.mkdir(parents=True, exist_ok=True)
    for item in src.iterdir():
        dst = target / item.name
        if item.is_dir():
            shutil.copytree(item, dst, dirs_exist_ok=True)
        else:
            shutil.copy2(item, dst)
    print('restored to', target)
    sys.exit()

stamp = datetime.datetime.now().strftime('%Y%m%d-%H%M%S')
run = DEST / stamp
run.mkdir(parents=True, exist_ok=True)
count = 0
for pattern in INCLUDE:
    for src in glob.glob(str(ROOT / pattern), recursive=True):
        p = pathlib.Path(src)
        if not p.is_file():
            continue
        rel = p.relative_to(ROOT)
        dst = run / rel
        dst.parent.mkdir(parents=True, exist_ok=True)
        # size-or-mtime skip keeps it cheap on a 7 GB machine
        if dst.exists() and dst.stat().st_size == p.stat().st_size and dst.stat().st_mtime >= p.stat().st_mtime:
            continue
        shutil.copy2(p, dst)
        count += 1
print(f'memory backed up locally: {count} files in {run.relative_to(ROOT)}')
