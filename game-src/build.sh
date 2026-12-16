#!/usr/bin/env bash
# Bundles the game into one offline HTML file: public/zombies.html
set -euo pipefail
cd "$(dirname "$0")"
bun build main.js --minify --format=iife --target=browser --outfile=/tmp/zg-bundle.js >/dev/null
python3 - <<'PY'
tpl = open('index.template.html', encoding='utf-8').read()
js = open('/tmp/zg-bundle.js', encoding='utf-8').read().replace('</script', '<\\/script')
out = tpl.replace('/*__BUNDLE__*/', js)
assert '__BUNDLE__' not in out
open('../public/zombies.html', 'w', encoding='utf-8').write(out)
print('public/zombies.html', len(out) // 1024, 'KB')
PY
