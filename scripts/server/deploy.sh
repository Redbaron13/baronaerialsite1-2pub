#!/usr/bin/env bash
# Reference copy. Rex installs this at /opt/bam/deploy.sh.
# authorized_keys forces this command. The client command is only $SSH_ORIGINAL_COMMAND.
set -euo pipefail

is_sha() {
  local candidate="${1-}"
  [[ "$candidate" =~ ^[0-9a-f]{40}$ ]]
}

require_exact_tip() {
  local sha="$1"
  local tip="$2"
  is_sha "$sha" && [[ "$sha" == "$tip" ]]
}

if [[ "${BASH_SOURCE[0]}" != "$0" ]]; then
  return 0
fi

sha="${SSH_ORIGINAL_COMMAND-}"
if ! is_sha "$sha"; then
  echo "rejected: SSH_ORIGINAL_COMMAND is not a 40-character lowercase hex SHA" >&2
  exit 1
fi

repo="/opt/bam/src"
remote="git@github.com:Redbaron13/baronaerialsite1-2pub.git"
lock_file="/opt/bam/locks/deploy.lock"

export GIT_SSH_COMMAND="ssh -i /opt/bam/github_deploy_key -o IdentitiesOnly=yes -o StrictHostKeyChecking=yes"

exec 9>"$lock_file"
flock -w 600 9

git -C "$repo" remote set-url origin "$remote"
git -C "$repo" fetch --prune origin main
tip="$(git -C "$repo" rev-parse origin/main)"
if ! require_exact_tip "$sha" "$tip"; then
  echo "rejected: SHA is not the tip of origin/main" >&2
  exit 1
fi
git -C "$repo" checkout --force --detach "$sha"

sudo -- /opt/bam/deploy-root.sh "$sha"
