#!/usr/bin/env bash
# Builds the site and runs every check that has to pass before a merge. CI (.github/workflows/site.yml) runs this same
# script, so a check added here runs in both places. Prints one line per check, and the output of a check only when it
# fails.
#
#   engine/scripts/check.sh        a check whose package is not installed is reported as NOT RUN (CI still runs it)
#   engine/scripts/check.sh --ci   print all output; a check that could not run is a failure
#
# Needs Python 3.12+ (openpyxl, pyyaml; frictionless for the data package) and Node.js 18+ (playwright with Chromium for
# the end-to-end tests; ajv and ajv-formats for OSCAL; found through NODE_PATH). Checks only that depend on the pull
# request itself (who may edit ua/reviews/ and ua/scenarios/proposals/) stay in the workflow.
set -uo pipefail
cd "$(dirname "$0")/../.." || exit 1

export CI_MODE=0
case "${1:-}" in
  "") ;;
  --ci) CI_MODE=1 ;;
  *) echo "usage: engine/scripts/check.sh [--ci]" >&2; exit 2 ;;
esac

LOGS=$(mktemp -d) || exit 1
export LOGS
trap 'rm -rf "$LOGS"' EXIT

# name | what must be importable (py:module or node:package, comma-separated; - for nothing) | command
CHECKS=$(cat <<'LIST'
# the user's paths through the built site in Chromium; first, because it takes longest
end-to-end|node:playwright|node engine/scripts/test_e2e.js
# the CISO Assistant sync script against a stand-in instance
ciso-assistant-sync|-|python3 engine/scripts/test_ciso_assistant_sync.py
# ua/data/*.csv and the mapping workbooks
data|-|python3 engine/scripts/validate.py --stats
# ua/data/parameters.csv and docs/parameters-conflicts.md follow «Параметр за законом» (issue #101); a restated value that
# differs from the cited rows fails (issue #145)
parameters-extract|-|python3 ua/tools/parameters/extract.py --check
parameters-compare|-|python3 ua/tools/parameters/compare.py --check
parameters-restated|-|python3 engine/scripts/test_parameters.py
# ua/data/sp800-53/ follows the NIST files and the mappings (issue #132)
sp800-53|-|python3 engine/tools/sp800-53/derive.py --check
# the ISO and CSF mappings compared through the NIST crosswalks: only that the queue is up to date, never its size
crosscheck|-|python3 engine/tools/sp800-53/crosscheck.py --check
# docs/requirements/: use-cases.csv is complete, names no country, and use-cases.md is built from it
requirements|-|python3 engine/scripts/use_cases.py --check
# ua/reviews/*.csv: format
reviews|-|python3 engine/scripts/reviews.py check
# ua/corpus/: only public texts that may be republished, each with its source (ua/corpus/README.md)
corpus|-|python3 engine/scripts/corpus.py check
# the static pages, and the Content-Security-Policy on every page
static-pages|-|python3 engine/scripts/static_pages.py --check
# types, allowed values, primary and foreign keys of every table in datapackage.json (issue #186)
data-package|py:frictionless|python3 engine/scripts/check_package.py
# the site finds the paragraph each provision cites in the act's text (engine/assets/js/locate.js)
locator|-|node engine/scripts/test_locate.js --min 95
# the SoA of fixed reader profiles; run test_soa.js --update only when a change is meant to change an SoA
golden-soa|-|node engine/scripts/test_soa.js
# what engine.js returns under every reader switch; run test_parity.js --update only when a change is meant to change it
engine-parity|-|node engine/scripts/test_parity.js
# the OSCAL export against the official JSON schemas (engine/tools/oscal/schemas/)
oscal|node:ajv,node:ajv-formats|node engine/scripts/test_oscal.js
# CSV cells that start like a formula, and scripts in Markdown pages (engine/assets/js/safe.js, SECURITY.md)
export-guards|-|node engine/scripts/test_safe.js
# data/SHA256SUMS covers what the build wrote
checksums|-|cd _site && sha256sum --check --quiet --strict data/SHA256SUMS
LIST
)

run_check() {
  local name needs cmd dep missing="" log start status
  IFS='|' read -r name needs cmd <<<"$1"
  log="$LOGS/$name"
  for dep in ${needs//,/ }; do
    case "$dep" in
      py:*) python3 -c "import ${dep#py:}" 2>/dev/null || missing="$missing ${dep#py:}" ;;
      node:*) node -e "require.resolve('${dep#node:}')" 2>/dev/null || missing="$missing ${dep#node:}" ;;
    esac
  done
  if [ -n "$missing" ]; then
    echo "NOT RUN  $name (not installed:$missing)" | tee "$log.notrun"
    return
  fi
  start=$SECONDS
  bash -c "$cmd" >"$log.out" 2>&1
  status=$?
  if [ "$status" -ne 0 ]; then
    touch "$log.failed"
    { echo "FAILED   $name: $cmd"; sed 's/^/    /' "$log.out"; } >"$log.report"
  elif [ "$CI_MODE" -eq 1 ]; then
    { echo "ok       $name ($((SECONDS - start)) s)"; sed 's/^/    /' "$log.out"; } >"$log.report"
  else
    echo "ok       $name ($((SECONDS - start)) s)" >"$log.report"
  fi
  cat "$log.report"
}
export -f run_check

# the checks read _site/, so without a build nothing else can be trusted
run_check "build|-|python3 engine/scripts/build.py"
if [ -e "$LOGS/build.failed" ]; then echo "The build failed; no other check was run."; exit 1; fi

# the checks only read, so they run side by side, one per processor
grep -v '^#' <<<"$CHECKS" | tr '\n' '\0' |
  xargs -0 -n 1 -P "$(getconf _NPROCESSORS_ONLN 2>/dev/null || echo 2)" bash -c 'run_check "$1"' _

count() { find "$LOGS" -name "*.$1" | wc -l | tr -d ' '; }
finished=$(count out) failed=$(count failed) notrun=$(count notrun)
expected=$(($(grep -cv '^#' <<<"$CHECKS") + 1))
echo "$((finished - failed)) passed, $failed failed, $notrun not run"
if [ $((finished + notrun)) -ne "$expected" ]; then echo "Expected $expected checks: some did not start."; exit 1; fi
[ "$failed" -eq 0 ] || exit 1
[ "$CI_MODE" -eq 0 ] || [ "$notrun" -eq 0 ] || exit 1
