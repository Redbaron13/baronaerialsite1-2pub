import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const script = join(root, "scripts/server/deploy.sh");
const rootScript = join(root, "scripts/server/deploy-root.sh");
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
  assert.equal(text.includes("Skipping deploy"), false);
  assert.match(text, /::error title=Deploy secrets missing::/);
  assert.match(text, /permissions:\n {2}contents: read/);
  assert.match(text, /environment: production/);
  assert.match(text, /actions\/checkout@11bd71901bbe5b1630ceea73d27597364c9af683/);
  assert.match(text, /tailscale\/github-action@064b10558093f38325e838ddea35486bdc6b1d5c/);
  assert.match(text, /appleboy\/ssh-action@0ff4204d59e8e51228ff73bce53f80d53301dee2/);
  assert.match(text, /tags: tag:ci/);
});

test("a SHA is accepted only when it is the tip of origin/main", () => {
  const sha = "a".repeat(40);
  const older = "b".repeat(40);
  const match = spawnSync(
    "bash",
    ["-c", 'source "$1"; require_exact_tip "$2" "$2"', "bash", script, sha],
    { encoding: "utf8" },
  );
  assert.equal(match.status, 0, match.stderr);
  const mismatch = spawnSync(
    "bash",
    ["-c", 'source "$1"; if require_exact_tip "$2" "$3"; then exit 0; else exit 3; fi', "bash", script, older, sha],
    { encoding: "utf8" },
  );
  assert.equal(mismatch.status, 3);
});

test("compose project comes from deploy.conf and Portainer labels abort", () => {
  const dir = mkdtempSync(join(tmpdir(), "bam-deploy-"));
  const conf = join(dir, "deploy.conf");
  writeFileSync(conf, "BAM_COMPOSE_PROJECT=baronaerial\n");
  const project = spawnSync(
    "bash",
    ["-c", 'source "$1"; read_compose_project "$2"', "bash", rootScript, conf],
    { encoding: "utf8" },
  );
  assert.equal(project.status, 0, project.stderr);
  assert.equal(project.stdout.trim(), "baronaerial");
  const missing = spawnSync(
    "bash",
    ["-c", 'source "$1"; read_compose_project "$2"', "bash", rootScript, join(dir, "absent.conf")],
    { encoding: "utf8" },
  );
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /rejected/);
  const labels = spawnSync(
    "bash",
    ["-c", 'source "$1"; if labels_include_portainer "$2"; then exit 0; else exit 3; fi', "bash", rootScript, '{"io.portainer.stack.name":"site"}'],
    { encoding: "utf8" },
  );
  assert.equal(labels.status, 0);
  const plain = spawnSync(
    "bash",
    ["-c", 'source "$1"; if labels_include_portainer "$2"; then exit 0; else exit 3; fi', "bash", rootScript, '{"com.docker.compose.project":"baronaerial"}'],
    { encoding: "utf8" },
  );
  assert.equal(plain.status, 3);
  const rootText = readFileSync(rootScript, "utf8");
  assert.match(rootText, /git -c safe\.directory="\$repo" -C "\$repo" archive "\$sha"/);
  assert.equal(rootText.includes("baronaerial-site:previous"), false);
  assert.match(rootText, /SECONDS \+ 120/);
});
