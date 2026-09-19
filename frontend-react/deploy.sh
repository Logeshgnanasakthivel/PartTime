#!/usr/bin/env bash
# Builds the React app and deploys it to the flexiwork-portal S3 bucket, with correct
# Cache-Control headers so repeat visitors don't re-download the whole bundle every time.
set -euo pipefail
cd "$(dirname "$0")"

BUCKET="s3://flexiwork-portal-mumbai"
REGION="ap-south-1"

echo "==> Building production bundle"
rm -rf dist
npx vite build

echo "==> Syncing hashed assets (long-cache, immutable - filenames change on every build)"
aws s3 sync dist/assets/ "$BUCKET/assets/" --delete --region "$REGION" \
  --cache-control "public, max-age=31536000, immutable"

echo "==> Syncing icons (moderate cache - not content-hashed, but rarely change)"
aws s3 sync dist/icons/ "$BUCKET/icons/" --delete --region "$REGION" \
  --cache-control "public, max-age=604800"

echo "==> Syncing everything else (no-cache - these must always be picked up fresh)"
aws s3 sync dist/ "$BUCKET/" --delete --region "$REGION" \
  --exclude "assets/*" --exclude "icons/*" \
  --cache-control "no-cache, no-store, must-revalidate"

echo "==> Deploy complete"
