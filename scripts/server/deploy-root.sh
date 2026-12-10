#!/usr/bin/env bash
# Reference copy. Rex installs this at /opt/bam/deploy-root.sh.
# Root-owned. The deploy user may run only this path, with one 40-hex argument.
set -euo pipefail

is_sha() {
  local candidate="${1-}"
  [[ "$candidate" =~ ^[0-9a-f]{40}$ ]]
}

read_compose_project() {
  local conf="$1"
  local project=""
  if [[ ! -f "$conf" ]]; then
    echo "rejected: ${conf} is missing" >&2
    return 1
  fi
  project="$(awk -F= '/^BAM_COMPOSE_PROJECT=/ { value=$2 } END { print value }' "$conf")"
  project="${project//$'\r'/}"
  project="${project#"${project%%[![:space:]]*}"}"
  project="${project%"${project##*[![:space:]]}"}"
  project="${project#\"}"
  project="${project%\"}"
  if [[ ! "$project" =~ ^[A-Za-z0-9][A-Za-z0-9_-]{0,62}$ ]]; then
    echo "rejected: BAM_COMPOSE_PROJECT is unset or invalid" >&2
    return 1
  fi
  printf '%s\n' "$project"
}

labels_include_portainer() {
  local labels="$1"
  [[ "$labels" == *'"io.portainer'* ]]
}

if [[ "${BASH_SOURCE[0]}" != "$0" ]]; then
  return 0
fi

sha="${1-}"
if ! is_sha "$sha"; then
  echo "rejected: argument is not a 40-character lowercase hex SHA" >&2
  exit 1
fi

repo="/opt/bam/src"
env_file="/opt/bam/secrets/app.env"
conf="/opt/bam/deploy.conf"
releases="/opt/bam/releases"
build_parent="/opt/bam/build"
site_image="baronaerial-site:latest"
outbox_image="baronaerial-outbox:latest"

if [[ ! -f "$env_file" ]]; then
  echo "rejected: ${env_file} is missing" >&2
  exit 1
fi

project="$(read_compose_project "$conf")"
tip="$(git -c safe.directory="$repo" -C "$repo" rev-parse origin/main)"
if [[ "$sha" != "$tip" ]]; then
  echo "rejected: SHA is not the tip of origin/main" >&2
  exit 1
fi

abort_if_portainer() {
  local id labels found
  local -a ids=()
  for found in \
    "$(docker ps -aq --filter "label=com.docker.compose.project=${project}")" \
    "$(docker ps -aq --filter ancestor=baronaerial-site:latest)" \
    "$(docker ps -aq --filter ancestor=baronaerial-outbox:latest)"
  do
    if [[ -n "$found" ]]; then
      # shellcheck disable=SC2206
      ids+=($found)
    fi
  done
  for id in "${ids[@]+"${ids[@]}"}"; do
    labels="$(docker inspect --format '{{json .Config.Labels}}' "$id")"
    if labels_include_portainer "$labels"; then
      echo "aborted: compose project ${project} is managed by Portainer. Use a Portainer stack webhook, or move the stack to plain compose before deploying." >&2
      exit 1
    fi
  done
}

record_image() {
  local name="$1"
  local dest="$2"
  if docker image inspect "$name" >/dev/null 2>&1; then
    docker image inspect --format '{{.Id}}' "$name" >"$dest"
  else
    printf 'absent\n' >"$dest"
  fi
}

restore_image() {
  local id_file="$1"
  local name="$2"
  local id
  id="$(tr -d '[:space:]' <"$id_file")"
  if [[ -z "$id" || "$id" == "absent" ]]; then
    echo "rollback: no recorded image for ${name}" >&2
    return 1
  fi
  docker tag "$id" "$name"
}

prune_releases() {
  local -a runs=()
  local run
  while IFS= read -r run; do
    runs+=("$run")
  done < <(find "$releases" -mindepth 1 -maxdepth 1 -type d ! -name current | sort)
  while [[ "${#runs[@]}" -gt 5 ]]; do
    rm -rf "${runs[0]}"
    runs=("${runs[@]:1}")
  done
}

wait_for_version() {
  local expected="$1"
  local deadline=$((SECONDS + 120))
  local delay=2
  while [[ "$SECONDS" -lt "$deadline" ]]; do
    if "${compose[@]}" exec -T site node -e 'fetch("http://127.0.0.1:3000/version.json").then(async (response) => { if (!response.ok) process.exit(1); const body = await response.json(); const expected = process.argv[1]; if (expected && body.sha !== expected) process.exit(1); }).catch(() => process.exit(1))' "$expected"; then
      return 0
    fi
    sleep "$delay"
    if [[ "$delay" -lt 20 ]]; then
      delay=$((delay * 2))
    fi
  done
  return 1
}

abort_if_portainer

install -d -m 0700 -o root -g root "$build_parent"
install -d -m 0700 -o root -g root "$releases"
stamp="$(date -u +%Y%m%dT%H%M%SZ)"
run_dir="${releases}/${stamp}"
mkdir -m 0700 "$run_dir"
record_image "$site_image" "${run_dir}/site.image-id"
record_image "$outbox_image" "${run_dir}/outbox.image-id"
if [[ -f "${releases}/current/compose.production.yml" ]]; then
  cp "${releases}/current/compose.production.yml" "${run_dir}/compose.production.yml"
fi
prune_releases

build_dir="$(mktemp -d "${build_parent}/bam.XXXXXXXX")"
chmod 0700 "$build_dir"
cleanup() {
  if [[ -n "${build_dir-}" && -d "$build_dir" ]]; then
    rm -rf "$build_dir"
  fi
}
trap cleanup EXIT

git -c safe.directory="$repo" -C "$repo" archive "$sha" | tar -x -C "$build_dir"
new_compose="${build_dir}/compose.production.yml"

compose=(docker compose -p "$project" --env-file "$env_file" -f "$new_compose")

rollback() {
  local restored=0
  if restore_image "${run_dir}/site.image-id" "$site_image"; then
    restored=1
  fi
  if restore_image "${run_dir}/outbox.image-id" "$outbox_image"; then
    restored=1
  fi
  if [[ -f "${run_dir}/compose.production.yml" ]]; then
    compose=(docker compose -p "$project" --env-file "$env_file" -f "${run_dir}/compose.production.yml")
    if "${compose[@]}" up -d; then
      if wait_for_version ""; then
        echo "rollback health: ok" >&2
      else
        echo "rollback health: failed" >&2
      fi
    else
      echo "rollback health: failed" >&2
    fi
  elif [[ "$restored" -eq 1 ]]; then
    echo "rollback: image ids restored; no saved compose file to start" >&2
  else
    echo "rollback: nothing recorded to restore" >&2
  fi
}

if ! "${compose[@]}" build --build-arg "BUILD_SHA=${sha}"; then
  rollback
  exit 1
fi

if ! "${compose[@]}" up -d; then
  rollback
  exit 1
fi

if ! wait_for_version "$sha"; then
  echo "health check failed for ${sha}" >&2
  rollback
  exit 1
fi

install -d -m 0700 -o root -g root "${releases}/current"
cp "$new_compose" "${releases}/current/compose.production.yml"
chmod 0640 "${releases}/current/compose.production.yml"
