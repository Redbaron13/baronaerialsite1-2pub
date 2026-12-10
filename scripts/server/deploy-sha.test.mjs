import assert from "node:assert/strict";
import { chmodSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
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
  assert.equal(text.includes("actions/checkout"), false);
  assert.match(text, /tailscale\/github-action@064b10558093f38325e838ddea35486bdc6b1d5c/);
  assert.match(text, /appleboy\/ssh-action@0ff4204d59e8e51228ff73bce53f80d53301dee2/);
  assert.match(text, /tags: tag:ci/);
});

test("a SHA is accepted only when it is the tip of origin/main", () => {
  const sha = "a".repeat(40);
  const older = "b".repeat(40);
  const match = spawnSync(
    "bash",
    ["-c", 'source "$1"; require_exact_tip "$2" "$2"', "bash", rootScript, sha],
    { encoding: "utf8" },
  );
  assert.equal(match.status, 0, match.stderr);
  const mismatch = spawnSync(
    "bash",
    ["-c", 'source "$1"; if require_exact_tip "$2" "$3"; then exit 0; else exit 3; fi', "bash", rootScript, older, sha],
    { encoding: "utf8" },
  );
  assert.equal(mismatch.status, 3);
});

test("compose project comes from deploy.conf and Portainer labels abort", () => {
  const dir = mkdtempSync(join(tmpdir(), "bam-deploy-"));
  const conf = join(dir, "deploy.conf");
  writeFileSync(conf, "BAM_COMPOSE_PROJECT=baronaerial\nBAM_STACK_MANAGER=compose\n");
  chmodSync(conf, 0o640);
  const project = spawnSync(
    "bash",
    ["-c", 'source "$1"; read_conf_value "$2" BAM_COMPOSE_PROJECT', "bash", rootScript, conf],
    { encoding: "utf8" },
  );
  assert.equal(project.status, 0, project.stderr);
  assert.equal(project.stdout.trim(), "baronaerial");
  const uppercase = spawnSync(
    "bash",
    ["-c", 'source "$1"; if project_name_ok "$2"; then exit 0; else exit 3; fi', "bash", rootScript, "Baronaerial"],
    { encoding: "utf8" },
  );
  assert.equal(uppercase.status, 3);
  const duplicate = join(dir, "duplicate.conf");
  writeFileSync(duplicate, "BAM_COMPOSE_PROJECT=one\nBAM_COMPOSE_PROJECT=two\n");
  const twice = spawnSync(
    "bash",
    ["-c", 'source "$1"; read_conf_value "$2" BAM_COMPOSE_PROJECT', "bash", rootScript, duplicate],
    { encoding: "utf8" },
  );
  assert.equal(twice.status, 1);
  assert.match(twice.stderr, /exactly once/);
  const link = join(dir, "link.conf");
  symlinkSync(conf, link);
  const linked = spawnSync(
    "bash",
    ["-c", 'source "$1"; assert_deploy_conf "$2"', "bash", rootScript, link],
    { encoding: "utf8" },
  );
  assert.equal(linked.status, 1);
  assert.match(linked.stderr, /symlink/);
  const loose = join(dir, "loose.conf");
  writeFileSync(loose, "BAM_COMPOSE_PROJECT=baronaerial\n");
  chmodSync(loose, 0o644);
  const looseMode = spawnSync(
    "bash",
    ["-c", 'source "$1"; assert_deploy_conf "$2"', "bash", rootScript, loose],
    { encoding: "utf8" },
  );
  assert.equal(looseMode.status, 1);
  assert.match(looseMode.stderr, /0600 or 0640/);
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
  assert.match(rootText, /git -c safe\.directory="\$mirror" -C "\$mirror" archive "\$sha"/);
  assert.match(rootText, /ps -a -q/);
  assert.match(rootText, /prev-src/);
  assert.match(rootText, /mirror\.git/);
  assert.match(rootText, /release-dir/);
  assert.match(rootText, /\.Image/);
  assert.match(rootText, /rel-\$\{stamp\}/);
  assert.match(rootText, /BAM_STACK_MANAGER/);
  assert.equal(rootText.includes('wait_for_version ""'), false);
  assert.equal(rootText.includes("baronaerial-site:previous"), false);
  assert.match(rootText, /SECONDS \+ 120/);
  assert.match(rootText, /\/opt\/bam\/lock/);
  const deployText = readFileSync(script, "utf8");
  assert.equal(deployText.includes("git "), false);
  assert.match(deployText, /exec sudo -- \/opt\/bam\/deploy-root\.sh "\$sha"/);
});
