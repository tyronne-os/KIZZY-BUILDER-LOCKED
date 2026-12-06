#!/usr/bin/env bash
# THE BAR from the shell (relay step 5, 2026-11-29 CST). Scores the saved prompts for the chosen items, applies the
# judge's fix between rounds, writes a dated report, and (with --render) waits for TJ's YES before a paid render.
#
#   bash tools/bar-run.sh --items i01,v03 --lens cooke_s4
#   bash tools/bar-run.sh --items all --rounds 3
#   bash tools/bar-run.sh --items i01 --render          (TJ must type YES; the server must already be ready)
#
# It never starts or stops a server, never rents anything, and never publishes. Renders use privateRun:true, so the
# saved prompt is used word for word. Test --render against a stand-in server, never the real one.
set -uo pipefail
cd "$(dirname "$0")/.." || exit 1
ROOT="$PWD"

usage() {
  cat <<'EOF'
bash tools/bar-run.sh [--items i01,v03|all] [--lens cooke_s4] [--rounds 1-3] [--render] [--api URL] [--yes]
  --items   which fixed cases (default all)
  --lens    lens recipe used as the DIRECTOR answer key (default: none)
  --rounds  score, fix with the judge's note, score again (default 1, at most 3)
  --render  after scoring, render each item and have Jev judge a start, middle and end frame
  --api     Kizzy's address (default http://127.0.0.1:8099); the stand-in test uses another port
  --yes     skip the typed YES (stand-in tests only)
  --results reuse a scored .ndjson instead of calling the models
  --report  write the report somewhere else (default docs/tests/reports/<date>-<time>.md)
  --outputs where rendered clips live (default diffusion/outputs)
EOF
}

ITEMS=all; LENS=''; ROUNDS=1; RENDER=0; API=http://127.0.0.1:8099; YES=0; RESULTS=''; REPORT_AT=''; OUTPUTS=''
while [ $# -gt 0 ]; do
  case "$1" in
    --items) ITEMS="${2:-}"; shift 2 ;;
    --lens) LENS="${2:-}"; shift 2 ;;
    --rounds) ROUNDS="${2:-1}"; shift 2 ;;
    --render) RENDER=1; shift ;;
    --api) API="${2:-}"; shift 2 ;;
    --yes) YES=1; shift ;;
    --results) RESULTS="${2:-}"; shift 2 ;;
    --report) REPORT_AT="${2:-}"; shift 2 ;;
    --outputs) OUTPUTS="${2:-}"; shift 2 ;;
    -h|--help) usage; exit 0 ;;
    *) echo "unknown option: $1" >&2; usage >&2; exit 2 ;;
  esac
done
case "$ROUNDS" in ''|*[!0-9]*) echo "--rounds must be 1 to 3" >&2; exit 2 ;; esac
[ "$ROUNDS" -ge 1 ] && [ "$ROUNDS" -le 3 ] || { echo "--rounds must be 1 to 3" >&2; exit 2; }

STAMP="$(TZ=America/Chicago date +%Y%m%d-%H%M)"
SINCE="$(date +%s%3N)"   # change is measured from here, never against this run's own rounds
REPORT="${REPORT_AT:-$ROOT/docs/tests/reports/$STAMP.md}"
[ -z "$REPORT_AT" ] && [ -e "$REPORT" ] && REPORT="${REPORT%.md}-$(TZ=America/Chicago date +%S).md"
TMP="$(mktemp -d /tmp/opencode/bar.XXXXXX)" || exit 1
CMD="bash tools/bar-run.sh --items $ITEMS${LENS:+ --lens $LENS} --rounds $ROUNDS$([ $RENDER -eq 1 ] && echo ' --render')$([ -n "$RESULTS" ] && echo " --results $RESULTS")"

echo "THE BAR · $STAMP CST"
echo "free checks: $(node tools/bar-lint.mjs | tail -1)"
echo "items: $ITEMS${LENS:+ · lens $LENS} · rounds $ROUNDS"

FILES=''
if [ -n "$RESULTS" ]; then
  [ -s "$RESULTS" ] || { echo "--results file is empty or missing: $RESULTS" >&2; exit 2; }
  FILES="$RESULTS"
  echo "— scored results reused: $RESULTS"
else
for r in $(seq 1 "$ROUNDS"); do
  echo "— round $r"
  if ! node tools/bar-score.mjs --items "$ITEMS" --lens "$LENS" --out "$TMP/r$r.ndjson" > "$TMP/r$r.log" 2>&1; then
    echo "  round $r did not finish; the tail says why:"
    tail -3 "$TMP/r$r.log" | sed 's/^/    /'
  fi
  [ -s "$TMP/r$r.ndjson" ] && FILES="${FILES:+$FILES,}$TMP/r$r.ndjson"
  [ "$r" -lt "$ROUNDS" ] || break
  FAILED="$(node -e '
    const fs = require("fs");
    const ids = fs.readFileSync(process.argv[1], "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l))
      .filter((o) => o.case && o.case.pass !== true).map((o) => o.case.id);
    process.stdout.write([...new Set(ids)].join(","));
  ' "$TMP/r$r.ndjson" 2>/dev/null)"
  [ -n "$FAILED" ] || { echo "  everything passed; no fix round needed"; break; }
  echo "  fixing: $FAILED"
  node tools/bar-prompts.mjs --from "$TMP/r$r.ndjson" --only "$FAILED" >> "$TMP/fix.log" 2>&1 || echo "  (fix pass had failures; see $TMP/fix.log)"
done
fi

[ -n "$FILES" ] || { echo "no round produced results; nothing to report" >&2; exit 1; }
node tools/bar-report.mjs --rounds "$FILES" --out "$REPORT" --command "$CMD" --since "$SINCE" || exit 1
echo "report: $REPORT"

if [ "$RENDER" -eq 1 ]; then
  echo "— render"
  RARGS=(--items "$ITEMS" --out "$TMP/render.json" --api "$API")
  [ -n "$OUTPUTS" ] && RARGS+=(--outputs "$OUTPUTS")
  [ "$YES" -eq 1 ] && RARGS+=(--yes)
  if node tools/bar-render.mjs "${RARGS[@]}"; then
    node tools/bar-report.mjs --rounds "$FILES" --out "$REPORT" --command "$CMD" --since "$SINCE" --render "$TMP/render.json"
    echo "report with frames: $REPORT"
  else
    echo "render stopped (see above); the scored report stands" >&2
    exit 4
  fi
fi
