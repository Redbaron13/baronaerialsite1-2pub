#!/usr/bin/env bash
# Reference copy. Rex installs this at /opt/bam/deploy-root.sh.
# Root-owned. The deploy user may run only this path, with one 40-hex argument.
set -euo pipefail

is_sha() {
  local candidate="${1-}"
  [[ "$candidate" =~ ^[0-9a-f]{40}$ ]]
}

sha="${1-}"
if ! is_sha "$sha"; then
  echo "rejected: argument is not a 40-character lowercase hex SHA" >&2
  exit 1
fi

repo="/opt/bam/src"
compose_file="${repo}/compose.production.yml"
env_file="/opt/bam/secrets/app.env"
image="baronaerial-site:latest"
previous="baronaerial-site:previous"

head="$(git -C "$repo" rev-parse HEAD)"
if [[ "$head" != "$sha" ]]; then
  echo "rejected: checkout is not the requested SHA" >&2
  exit 1
fi
git -C "$repo" merge-base --is-ancestor "$sha" origin/main

compose=(docker compose --project-directory "$repo" -f "$compose_file")
if [[ -f "$env_file" ]]; then
  compose+=(--env-file "$env_file")
fi

rollback() {
  if docker image inspect "$previous" >/dev/null 2>&1; then
    docker tag "$previous" "$image"
    "${compose[@]}" up -d
  fi
}

if docker image inspect "$image" >/dev/null 2>&1; then
  docker tag "$image" "$previous"
fi

if ! "${compose[@]}" build --build-arg "BUILD_SHA=${sha}"; then
  rollback
  exit 1
fi

if ! "${compose[@]}" up -d; then
  rollback
  exit 1
fi

healthy=0
attempt=1
while [[ "$attempt" -le 10 ]]; do
  if "${compose[@]}" exec -T site node -e 'fetch("http://127.0.0.1:3000/version.json").then(async (response) => { const body = await response.json(); if (body.sha !== process.argv[1]) process.exit(1); }).catch(() => process.exit(1))' "$sha"; then
    healthy=1
    break
  fi
  sleep 3
  attempt=$((attempt + 1))
done

if [[ "$healthy" -ne 1 ]]; then
  echo "health check failed for ${sha}" >&2
  rollback
  exit 1
fi
