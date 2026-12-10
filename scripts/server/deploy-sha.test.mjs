import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const script = join(root, "scripts/server/deploy.sh");
const workflow = join(root, ".github/workflows/deploy.yml");

function runSha(command) {
  return spawnSync("bash", [script], {
    env: { ...process.env, SSH_ORIGINAL_COMMAND: command },
    encoding: "utf8",
  });
}

test("is_sha accepts a 40-character lowercase hex SHA", () => {
  const sha = "abc123def456abc123def456abc123def456abcd";
  const result = spawnSync(
    "bash",
    ["-c", 'source "$1"; is_sha "$2"', "bash", script, sha],
    { encoding: "utf8" },
  );
  assert.equal(result.status, 0, result.stderr);
});

test("deploy.sh rejects a bad SHA before git or sudo", () => {
  const result = runSha("not-a-sha");
  assert.equal(result.status, 1);
  assert.match(result.stderr, /rejected/);
  assert.equal(result.stdout.includes("sudo"), false);
});

test("deploy.sh rejects a command smuggled after a SHA", () => {
  const result = runSha(`${"a".repeat(40)};touch /tmp/bam-deploy-rejected`);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /rejected/);
});

test("the deploy workflow is push-to-main only and pins actions", () => {
  const text = readFileSync(workflow, "utf8");
  assert.equal(text.includes("pull_request_target"), false);
  assert.match(text, /permissions:\n {2}contents: read/);
  assert.match(text, /environment: production/);
  assert.match(text, /actions\/checkout@11bd71901bbe5b1630ceea73d27597364c9af683/);
  assert.match(text, /tailscale\/github-action@064b10558093f38325e838ddea35486bdc6b1d5c/);
  assert.match(text, /appleboy\/ssh-action@0ff4204d59e8e51228ff73bce53f80d53301dee2/);
  assert.match(text, /tags: tag:ci/);
});
