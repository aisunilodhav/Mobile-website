#!/usr/bin/env bash
# Resolves Cloudflare resource ids (D1 + KV) and patches the placeholders
# in wrangler.jsonc. Idempotent — safe to run repeatedly.
# Needs: CLOUDFLARE_API_TOKEN + CLOUDFLARE_ACCOUNT_ID in the environment.
set -euo pipefail

patch_placeholder() {
  local placeholder="$1" value="$2"
  if grep -q "$placeholder" wrangler.jsonc; then
    node -e '
      const fs = require("fs");
      const [placeholder, value] = process.argv.slice(1);
      let s = fs.readFileSync("wrangler.jsonc", "utf8");
      s = s.split(placeholder).join(value);
      fs.writeFileSync("wrangler.jsonc", s);
    ' "$placeholder" "$value"
    echo "✅ patched $placeholder -> $value"
  else
    echo "ℹ️  $placeholder already set — skipping"
  fi
}

extract_json_id() {
  # Reads JSON on stdin, prints the id of the entry matching $1 in name/title.
  node -e '
    let d = "";
    process.stdin.on("data", (c) => (d += c)).on("end", () => {
      try {
        const j = JSON.parse(d);
        const rows = Array.isArray(j) ? j : j.result || j.namespaces || [];
        const wanted = process.argv[1];
        const hit = rows.find((r) => r.name === wanted || r.title === wanted);
        console.log(hit ? hit.uuid || hit.id || "" : "");
      } catch {
        console.log("");
      }
    });
  ' "$1"
}

echo "── D1 database ─────────────────────────────"
D1_ID="$(npx wrangler d1 list 2>/dev/null | extract_json_id 'mobile-shop-db' || true)"
if [ -z "$D1_ID" ]; then
  echo "❌ D1 database 'mobile-shop-db' nahi mila."
  echo "   Pehle banao: dash.cloudflare.com → D1 → Create database → naam 'mobile-shop-db'"
  exit 1
fi
patch_placeholder "REPLACE_WITH_YOUR_D1_DATABASE_ID" "$D1_ID"

echo "── KV namespace ────────────────────────────"
KV_JSON="$(npx wrangler kv namespace list 2>/dev/null || npx wrangler kv:namespace list 2>/dev/null || true)"
KV_ID="$(extract_json_id 'RATE_LIMIT' <<< "$KV_JSON" || true)"

if [ -z "$KV_ID" ]; then
  echo "⏳ KV namespace 'RATE_LIMIT' bana rahe hain..."
  KV_OUT="$( (npx wrangler kv namespace create RATE_LIMIT 2>/dev/null || npx wrangler kv:namespace create RATE_LIMIT) || true)"
  KV_ID="$(grep -oE '[a-f0-9]{32}' <<< "$KV_OUT" | head -1 || true)"
fi

if [ -z "$KV_ID" ]; then
  echo "❌ KV namespace ka id nahi mila. Khud banao:"
  echo "   dash.cloudflare.com → Workers & Pages → KV → Create namespace → naam 'RATE_LIMIT'"
  exit 1
fi
patch_placeholder "REPLACE_WITH_YOUR_KV_NAMESPACE_ID" "$KV_ID"

echo "── Done ───────────────────────────────────"
grep -A3 '"d1_databases"' wrangler.jsonc | head -5
grep -A3 '"kv_namespaces"' wrangler.jsonc | head -5
