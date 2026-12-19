#!/usr/bin/env bash
# Fails if a data export or env file appears anywhere in the history of HEAD.
set -euo pipefail

names=$(git -c core.quotePath=false log HEAD --name-only --diff-filter=AMR --pretty=format:)
bad=$(printf '%s\n' "$names" \
  | grep -iE '\.(csv|tsv|xlsx|xls|xlsm|numbers|ods)$|(^|/)\.env($|\.)' \
  | grep -vE '(^|/)\.env\.example$' \
  | sort -u || true)

if [ -n "$bad" ]; then
  echo "Data or env files must not be committed:" >&2
  printf '%s\n' "$bad" >&2
  exit 1
fi
echo "No data or env files in history."
