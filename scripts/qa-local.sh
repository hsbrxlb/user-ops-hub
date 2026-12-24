#!/usr/bin/env bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
gate=scripts/check-artifact-copy.py
if [[ ! -f $gate ]]; then
  gate=$(git config --path --get hub.copyGate || true)
fi
if [[ ! -f $gate ]]; then
  echo 'Set git config --local hub.copyGate /absolute/path/to/check-artifact-copy.py to use the local copy checker.' >&2
  exit 1
fi
copy=(python3 -B "$gate" --allowlist "$(dirname "$gate")/artifact-copy-allowlist.json")
judge=$(git config --get artifactCopy.judge || true)
if [[ -n $judge ]]; then copy+=(--judge "$judge"); fi

scratch=$(mktemp -d "${TMPDIR:-/tmp}/hub-qa.XXXXXXXX")
work=$(mktemp -d "${TMPDIR:-/tmp}/hub-qa-work.XXXXXXXX")
cleanup() {
  # Scratch dirs live under $TMPDIR (/var/folders or /tmp): delete them outright, never park ~1 GB copies in the Trash.
  for d in "$scratch" "$work"; do rm -rf "$d"; done
}
trap cleanup EXIT
root=$PWD
changed_light=1
if [[ $# == 0 ]]; then
  # Auto-shrink public images over the size limit (originals go to build-artifacts/originals, git-ignored).
  py_pil=python3
  "$py_pil" -c 'import PIL' 2>/dev/null || { [[ -x /usr/bin/python3 ]] && /usr/bin/python3 -c 'import PIL' 2>/dev/null && py_pil=/usr/bin/python3; }
  "$py_pil" -B scripts/compress-public-images.py
  git diff --quiet refs/remotes/origin/main -- apps/light-research 2>/dev/null && changed_light=0
elif [[ $# == 2 ]]; then
  git diff --quiet "$1" "$2" -- apps/light-research 2>/dev/null && changed_light=0
else
  echo 'Usage: scripts/qa-local.sh [base tip]' >&2
  exit 2
fi
[[ ${LIGHT_RESEARCH_QA:-auto} == all ]] && changed_light=1
[[ -d apps/light-research ]] || changed_light=0

# Independent gates run in parallel; logs appear only for failures.
copy_gate() {
  if [[ $# == 2 ]]; then
    "${copy[@]}" --range "$1" "$2"
  else
    "${copy[@]}" --staged
    "${copy[@]}" --range refs/remotes/origin/main HEAD
  fi
}
light_research() {
  cd "$1/apps/light-research"
  # Cache node_modules by lockfile + node version (APFS clone copy) to skip npm ci.
  key=$(cat package-lock.json | shasum -a 256 | cut -c1-16)-$(node -p process.versions.node)
  cache="$HOME/.cache/hub-qa/node_modules-$key"
  if [[ -d $cache ]]; then
    cp -Rc "$cache" node_modules 2>/dev/null || cp -R "$cache" node_modules
  else
    npm ci --silent
    mkdir -p "$HOME/.cache/hub-qa"
    cp -Rc node_modules "$cache.tmp.$$" 2>/dev/null || cp -R node_modules "$cache.tmp.$$"
    mv "$cache.tmp.$$" "$cache" 2>/dev/null || rm -rf "$cache.tmp.$$"
  fi
  npm test >"$2/lr-test.log" 2>&1 & t=$!
  npm run lint >"$2/lr-lint.log" 2>&1 & l=$!
  rc=0
  npm run build -- --webpack || rc=1
  wait $t || { cat "$2/lr-test.log"; rc=1; }
  wait $l || { cat "$2/lr-lint.log"; rc=1; }
  [[ $rc == 0 ]] && npm run typecheck || rc=1
  return $rc
}
jobs_dir="$work/jobs"
mkdir -p "$jobs_dir"
if [[ $# == 2 ]]; then
  ( copy_gate "$1" "$2" ) >"$jobs_dir/copy.log" 2>&1 & copy_pid=$!
else
  ( copy_gate ) >"$jobs_dir/copy.log" 2>&1 & copy_pid=$!
fi
if [[ $# == 2 ]]; then
  git archive "$2" | tar -x -C "$scratch"
  srcdir=$scratch
else
  srcdir=$root
fi
( cd "$srcdir" && bash scripts/check-site.sh "$scratch/public-dist" ) >"$jobs_dir/site.log" 2>&1 & site_pid=$!
light_pid=
if [[ $changed_light == 1 ]]; then
  # Run against a clean copy so the working tree gets no build output.
  lr_src=$work/lr-src
  mkdir -p "$lr_src/apps"
  rsync -a --exclude=node_modules --exclude='.next*' "$srcdir/apps/light-research" "$lr_src/apps/"
  ( light_research "$lr_src" "$jobs_dir" ) >"$jobs_dir/light.log" 2>&1 & light_pid=$!
fi
browser_audit_gate() {
  local audit_script="${HOME:-}/.agents/skills/webpage-check/scripts/audit_page.py"
  [[ -f $audit_script ]] || return 0
  local audit_py=''
  if command -v python3 >/dev/null 2>&1 && python3 -c 'import playwright' 2>/dev/null; then
    audit_py=python3
  elif [[ -x /usr/bin/python3 ]] && /usr/bin/python3 -c 'import playwright' 2>/dev/null; then
    audit_py=/usr/bin/python3
  else
    return 0
  fi

  local -a raw_html=()
  if [[ $# == 2 ]]; then
    while IFS= read -r f; do
      [[ -n $f ]] && raw_html+=("$f")
    done < <(git diff --name-only --diff-filter=AM "$1" "$2" -- '*.html' 2>/dev/null || true)
  else
    if git rev-parse --verify -q refs/remotes/origin/main >/dev/null 2>&1; then
      while IFS= read -r f; do
        [[ -n $f ]] && raw_html+=("$f")
      done < <(git diff --name-only --diff-filter=AM refs/remotes/origin/main...HEAD -- '*.html' 2>/dev/null || true)
    fi
    while IFS= read -r f; do
      [[ -n $f ]] && raw_html+=("$f")
    done < <(git diff --name-only --diff-filter=AM HEAD -- '*.html' 2>/dev/null || true)
    while IFS= read -r f; do
      [[ -n $f ]] && raw_html+=("$f")
    done < <(git ls-files --others --exclude-standard -- '*.html' 2>/dev/null || true)
  fi

  local -a targets=()
  local seen_list='|' f
  for f in "${raw_html[@]+"${raw_html[@]}"}"; do
    [[ $seen_list == *"|$f|"* ]] && continue
    seen_list+="$f|"
    [[ -f "$scratch/public-dist/$f" ]] || continue
    targets+=("$f")
    if (( ${#targets[@]} >= 3 )); then break; fi
  done

  [[ ${#targets[@]} -gt 0 ]] || return 0

  "$audit_py" - "$scratch/public-dist" "$audit_script" "$work/audit" "${targets[@]}" <<'PY'
import functools, http.server, socketserver, subprocess, sys, threading
from pathlib import Path
from urllib.parse import quote

dist_dir, audit_script, out_root, *targets = sys.argv[1:]

class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, fmt, *args):
        pass

class ThreadingHTTPServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True
    request_queue_size = 128

handler = functools.partial(QuietHandler, directory=dist_dir)
server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
port = server.server_address[1]
thread = threading.Thread(target=server.serve_forever, daemon=True)
thread.start()

rc = 0
try:
    for idx, rel in enumerate(targets, 1):
        url = f"http://127.0.0.1:{port}/{quote(rel)}"
        out_dir = Path(out_root) / f"page-{idx}"
        res = subprocess.run(
            [sys.executable, audit_script, url, "--out-dir", str(out_dir)],
            capture_output=True,
            text=True,
            timeout=90,
        )
        if res.returncode != 0:
            rc = res.returncode if res.returncode in (1, 2) else 1
            sys.stderr.write(f"Browser audit blocked {rel} (exit {res.returncode}):\n")
            if res.stdout:
                sys.stderr.write(res.stdout)
            if res.stderr:
                sys.stderr.write(res.stderr)
        else:
            print(f"Browser audit passed: {rel}")
finally:
    server.shutdown()
    server.server_close()

sys.exit(rc)
PY
}

fail=0
wait "$copy_pid" || { fail=1; cat "$jobs_dir/copy.log" >&2; }
wait "$site_pid" || { fail=1; cat "$jobs_dir/site.log" >&2; }
if [[ -n $light_pid ]]; then wait "$light_pid" || { fail=1; cat "$jobs_dir/light.log" >&2; }; fi
[[ $fail == 0 ]] || { echo 'Local Hub QA failed.' >&2; exit 1; }
browser_audit_gate "$@" || { echo 'Local Hub QA failed: browser audit gate blocked.' >&2; exit 1; }
[[ -z $light_pid ]] && echo 'apps/light-research unchanged from base: skipped its build and tests (LIGHT_RESEARCH_QA=all forces them).'
echo "Local Hub QA passed in ${SECONDS}s."
