import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";

test("reads index only, including unborn HEAD, rename, binary and deleted files", async (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "stageleaf-"));
  const git = (...args) =>
    execFileSync(
      "git",
      [
        "-c",
        "user.name=test",
        "-c",
        "user.email=test@example.org",
        "-c",
        "commit.gpgsign=false",
        ...args,
      ],
      { cwd },
    );
  const write = (name, text) => writeFileSync(join(cwd, name), text);
  git("init", "-q");
  const proc = spawn(process.execPath, [
    "cli.js",
    "--staged",
    cwd,
    "--no-open",
  ]);
  t.after(() => {
    proc.kill();
    rmSync(cwd, { recursive: true, force: true });
  });
  const [data] = await once(proc.stdout, "data");
  const url = data.toString().trim().split(" ").at(-1);
  const read = async () => (await (await fetch(url + "diff-3")).json()).files;
  assert.deepEqual(await read(), []);
  write("a", "before\n");
  write("b", "rename\n");
  write("c", "removed\n");
  git("add", ".");
  assert.deepEqual((await read())[0].lines, ["@@ -0,0 +1 @@", "+before"]);
  git("commit", "-qm", "base");
  git("mv", "b", "中文 file");
  git("rm", "c");
  write("a", "staged\n");
  write("image", "\0binary");
  git("add", ".");
  write("a", "unstaged\n");
  const files = await read();
  assert.deepEqual(files.find((f) => f.path === "a").lines.slice(1), [
    "-before",
    "+staged",
  ]);
  assert.equal(files.find((f) => f.status === "R").path, "中文 file");
  assert.equal(files.find((f) => f.status === "D").path, "c");
  assert.match(files.find((f) => f.path === "image").info, /Binary/);
});

test("default reads final working tree without touching the index", async (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "stageleaf-test-"));
  const git = (...args) => execFileSync("git", args, { cwd });
  const write = (name, text) => writeFileSync(join(cwd, name), text);
  git("init", "-q");
  const proc = spawn(process.execPath, ["cli.js", cwd, "--no-open"]);
  t.after(() => {
    proc.kill();
    rmSync(cwd, { recursive: true, force: true });
  });
  const [data] = await once(proc.stdout, "data");
  const url = data.toString().trim().split(" ").at(-1);
  const read = async () => (await (await fetch(url + "diff-3")).json()).files;
  write("a", "base\n");
  assert.equal((await read())[0].path, "a");
  assert.throws(() => readFileSync(join(cwd, ".git/index")), {
    code: "ENOENT",
  });
  write(".gitignore", "secret\n");
  write("deleted", "old");
  git("add", ".");
  git(
    "-c",
    "user.name=test",
    "-c",
    "user.email=test@example.org",
    "-c",
    "commit.gpgsign=false",
    "commit",
    "-qm",
    "base",
  );
  write("a", "partial");
  git("add", "a");
  write("a", "final\n");
  write("secret", "ignore");
  write("新 file", "new");
  rmSync(join(cwd, "deleted"));
  const index = () => readFileSync(join(cwd, ".git/index"));
  const before = index();
  const files = await read();
  assert.deepEqual(
    files.map((f) => f.path),
    ["a", "deleted", "新 file"],
  );
  assert.deepEqual(files[0].lines.slice(1), ["-base", "+final"]);
  assert.equal(files[1].status, "D");
  assert.deepEqual(index(), before);
});
