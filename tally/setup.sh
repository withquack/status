#!/usr/bin/env bash
# One-time setup of the tally and of the D1 database it shares with status.quack.host's function. Run from the
# repository's root, once wrangler may act for the QuackHost account: `npx wrangler login --browser=false` prints the
# address to open, rather than starting a browser.
#
# In HetrixTools, a key that may only read, limited to the API calls v3 Uptime Monitors, v3 Uptime Report, v3 Downtimes
# and v3 Status Pages. In New Relic, the user key of quack-api, a basic user in the User group: the free plan has no
# Read only role. Both are the keys api.quack.host has in fly secrets.
#
# Then commit the two wrangler.toml files, now with the database's ID, and push: Cloudflare Pages builds
# status.quack.host with the function bound to the database. So that a push to main deploys the tally too, connect this
# repository in the dashboard (Workers & Pages > status-tally > Settings > Builds): branch main, deploy command
# `npx wrangler deploy -c tally/wrangler.toml`, no build command, the repository's root as its path, build watch path
# `tally/*`, and no builds for other branches. The dashboard then offers to rename the wrangler.toml beside
# package.json to status-tally: leave it, as that one is the Pages project's.
set -euo pipefail
export WRANGLER_SEND_METRICS=false
cd "$(dirname "$0")/.."

# Near New York, as what customers use is. Its ID goes into both wrangler.toml files here, not by wrangler's offer.
npx wrangler d1 create status-tally --location enam --update-config=false
# From the account's list: `d1 info` would look the name up in wrangler.toml, which has no ID yet.
id=$(npx wrangler d1 list --json | node -e 'let s = ""; process.stdin.on("data", (d) => (s += d)).on("end", () => process.stdout.write(JSON.parse(s).find((db) => db.name === "status-tally").uuid))')
sed -i "s/00000000-0000-0000-0000-000000000000/$id/" wrangler.toml tally/wrangler.toml
npx wrangler d1 migrations apply status-tally --remote -c tally/wrangler.toml

npx wrangler deploy -c tally/wrangler.toml
read -rsp 'HetrixTools API key: ' hetrixtools && echo
read -rsp 'New Relic user key (NRAK-...): ' newrelic && echo
read -rsp 'Deploy hook for status.quack.host (Cloudflare Pages: status > Settings > Builds > Deploy hooks): ' hook && echo
# Through stdin, so no key is on a command line.
HETRIXTOOLS_API_KEY=$hetrixtools NEW_RELIC_API_KEY=$newrelic STATUS_DEPLOY_HOOK=$hook node -e '
  const { HETRIXTOOLS_API_KEY, NEW_RELIC_API_KEY, STATUS_DEPLOY_HOOK } = process.env;
  process.stdout.write(JSON.stringify({ HETRIXTOOLS_API_KEY, NEW_RELIC_API_KEY, STATUS_DEPLOY_HOOK }));
' | npx wrangler secret bulk -c tally/wrangler.toml
