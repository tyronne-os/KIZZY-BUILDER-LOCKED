#!/usr/bin/env python3
"""Mirror everything the IDE has rendered or edited into a LOCAL vault.

NOTE 2026-12-05: Hugging Face is switched off until TJ pays the account.
The old version uploaded to the private HF vault (AIBRUH/beryl-vanity-vault)
via `hf auth login` and threw OfflineModeIsEnabled. That code is removed.
Nothing here touches the network; the vault is data/backups/vault/.

Only files TJ deleted in the studio (data/vault-deletions.jsonl) are removed
from the mirror. A file that is merely missing here is left alone.
Prints one JSON line: {"ok": true, "uploaded": n, "total": n, "deleted": n}
"""
import json
import os
import shutil

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VAULT = os.path.join(ROOT, "data", "backups", "vault")
OUTPUTS = os.path.join(ROOT, "diffusion", "outputs")
MEDIA = (".mp4", ".webm", ".png", ".jpg", ".jpeg", ".webp")
EXTRA = {"ide/projects/studio.json": os.path.join(ROOT, "data", "studio.json"),
         "ide/projects/media-index.json": os.path.join(ROOT, "data", "media-index.json")}


def local_files():
    """(relative-vault-path, absolute-source-path) for everything that belongs in the vault."""
    out = []
    for folder, _, names in os.walk(OUTPUTS):
        for n in names:
            if n.lower().endswith(MEDIA):
                src = os.path.join(folder, n)
                out.append((os.path.join("ide", os.path.relpath(src, ROOT)), src))
    for rel, src in EXTRA.items():
        if os.path.isfile(src):
            out.append((rel, src))
    return out


def main():
    files = local_files()
    os.makedirs(VAULT, exist_ok=True)
    uploaded = 0
    for rel, src in files:
        dst = os.path.join(VAULT, rel)
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        if os.path.exists(dst) and os.path.getsize(dst) == os.path.getsize(src) and os.path.getmtime(dst) >= os.path.getmtime(src):
            continue
        shutil.copy2(src, dst)
        uploaded += 1

    # remove only what TJ deleted in the studio
    deleted = 0
    log = os.path.join(ROOT, "data", "vault-deletions.jsonl")
    if os.path.isfile(log):
        with open(log, encoding="utf-8") as fh:
            for line in fh:
                try:
                    rec = json.loads(line)
                except Exception:
                    continue
                name = rec.get("name") or rec.get("file")
                if not name:
                    continue
                for sub in ("ide/diffusion/outputs", "ide"):
                    p = os.path.join(VAULT, sub, name)
                    if os.path.isfile(p):
                        os.remove(p)
                        deleted += 1
                        break

    print(json.dumps({"ok": True, "uploaded": uploaded, "total": len(files), "deleted": deleted}))


if __name__ == "__main__":
    main()
