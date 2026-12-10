#!/usr/bin/env bash
# Push this repo to GitHub through the REST API, no git remote and no credential in the shell.
#
#   TOKEN_FILE=~/.github-exit-token ./scripts/push-via-api.sh
#
# The token file must be chmod 600 and contain only the token. Nothing is echoed.
set -euo pipefail

OWNER="${OWNER:-daarrkkyy1261-svg}"
REPO="${REPO:-exit}"
TOKEN_FILE="${TOKEN_FILE:-$HOME/.github-exit-token}"
API="https://api.github.com"

[ -f "$TOKEN_FILE" ] || { echo "no token file at $TOKEN_FILE" >&2; exit 1; }
perms=$(stat -c '%a' "$TOKEN_FILE")
[ "$perms" = "600" ] || { echo "token file must be 600, it is $perms" >&2; exit 1; }
TOKEN=$(cat "$TOKEN_FILE")
[ -n "$TOKEN" ] || { echo "token file is empty" >&2; exit 1; }

auth=(-H "Authorization: Bearer $TOKEN" -H "Accept: application/vnd.github+json" -H "X-GitHub-Api-Version: 2022-11-28")

# 1. Create the repo if it is not there yet.
code=$(curl -s -o /tmp/repo.json -w '%{http_code}' "${auth[@]}" "$API/repos/$OWNER/$REPO")
if [ "$code" = "404" ]; then
  code=$(curl -s -o /tmp/repo.json -w '%{http_code}' -X POST "${auth[@]}" "$API/user/repos" \
    -d "{\"name\":\"$REPO\",\"description\":\"Exit - what your Solana token exit really costs, priced against the size you hold\",\"private\":false,\"has_issues\":true,\"has_wiki\":false}")
  [ "$code" = "201" ] || { echo "repo create failed: $code" >&2; head -c 400 /tmp/repo.json >&2; exit 1; }
  echo "created $OWNER/$REPO"
else
  echo "repo already exists"
fi

# 2. Build a tree of every tracked file as blobs.
echo '{"tree":['
first=1
while IFS= read -r f; do
  b64=$(base64 -w0 "$f")
  blob=$(curl -s "${auth[@]}" -X POST "$API/repos/$OWNER/$REPO/git/blobs" \
    -d "{\"content\":\"$b64\",\"encoding\":\"base64\"}")
  sha=$(printf '%s' "$blob" | python3 -c 'import json,sys; print(json.load(sys.stdin)["sha"])')
  [ $first -eq 1 ] || echo ','
  first=0
  printf '{"path":"%s","mode":"100644","type":"blob","sha":"%s"}' "$f" "$sha"
done < <(git ls-files)
echo ']}' > /tmp/tree.json

treesha=$(curl -s "${auth[@]}" -X POST "$API/repos/$OWNER/$REPO/git/trees" -d @/tmp/tree.json \
  | python3 -c 'import json,sys; print(json.load(sys.stdin)["sha"])')
echo "tree $treesha"

# 3. Commit that tree on top of whatever is there (or as the first commit).
parent=$(curl -s "${auth[@]}" "$API/repos/$OWNER/$REPO/git/ref/heads/main" \
  | python3 -c 'import json,sys
try:
    print(json.load(sys.stdin)["object"]["sha"])
except Exception:
    print("")')
msg=$(git log -1 --pretty=%s | sed 's/"/\\"/g')
if [ -n "$parent" ]; then
  commit=$(curl -s "${auth[@]}" -X POST "$API/repos/$OWNER/$REPO/git/commits" \
    -d "{\"message\":\"$msg\",\"tree\":\"$treesha\",\"parents\":[\"$parent\"]}" \
    | python3 -c 'import json,sys; print(json.load(sys.stdin)["sha"])')
  curl -s "${auth[@]}" -X PATCH "$API/repos/$OWNER/$REPO/git/refs/heads/main" \
    -d "{\"sha\":\"$commit\"}" > /dev/null
else
  commit=$(curl -s "${auth[@]}" -X POST "$API/repos/$OWNER/$REPO/git/commits" \
    -d "{\"message\":\"$msg\",\"tree\":\"$treesha\"}" \
    | python3 -c 'import json,sys; print(json.load(sys.stdin)["sha"])')
  curl -s "${auth[@]}" -X POST "$API/repos/$OWNER/$REPO/git/refs" \
    -d "{\"ref\":\"refs/heads/main\",\"sha\":\"$commit\"}" > /dev/null
fi
echo "pushed commit $commit"
echo "https://github.com/$OWNER/$REPO"
