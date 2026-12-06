#!/usr/bin/env bash
# Push the project to the clean repository KIZZY-HIGHCLERE as one snapshot commit. No old history, no data/, no nested
# repositories. Never push a branch there: the old history holds private data.
set -euo pipefail
cd "$(dirname "$(readlink -f "$0")")/.."
URL=https://github.com/tyronne-os/KIZZY-HIGHCLERE.git
export GIT_INDEX_FILE="$(mktemp -u)"; trap 'rm -f "$GIT_INDEX_FILE"' EXIT
git add -A . 2>/dev/null
git rm -r -q --cached --ignore-unmatch data >/dev/null
git ls-files -s | awk '$1=="160000"{print $4}' | xargs -r git rm -q --cached
if git grep --cached -qIE "nvapi-[A-Za-z0-9_-]{30,}|sk-[A-Za-z0-9_-]{30,}|hf_[A-Za-z0-9]{30,}|ghp_[A-Za-z0-9]{30,}|BEGIN [A-Z ]*PRIVATE KEY"; then echo "Stopped: something looks like a key."; exit 1; fi
tree=$(git write-tree)
parent=$(git ls-remote "$URL" refs/heads/main | cut -f1)
[ -n "$parent" ] && git fetch -q "$URL" main
commit=$(git commit-tree "$tree" ${parent:+-p "$parent"} -m "$(TZ=America/Chicago date '+%Y-%m-%d %H:%M %Z'): Kizzy Highclere snapshot")
git push -q "$URL" "$commit:refs/heads/main"
echo "Pushed $(git ls-files | wc -l) files to KIZZY-HIGHCLERE."
