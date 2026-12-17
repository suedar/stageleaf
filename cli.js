#!/usr/bin/env node
import { execFileSync, spawn } from "node:child_process";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  readFileSync,
  copyFileSync,
  existsSync,
  mkdtempSync,
  rmSync,
} from "node:fs";
import { basename } from "node:path";
import { createHash, randomUUID } from "node:crypto";

import "./web/locales.js";
const locale =
  process.env.LC_ALL ||
  process.env.LC_MESSAGES ||
  process.env.LANG ||
  Intl.DateTimeFormat().resolvedOptions().locale;
const t = globalThis.stageleafLocales[/^zh/i.test(locale) ? "zh" : "en"];
const args = process.argv.slice(2);
if (args.includes("--help")) {
  console.log(t.help);
  process.exit();
}
const staged = args.includes("--staged");
let cwd = args.find((a) => !a.startsWith("--")) || process.cwd();
const git = (...args) => run({}, ...args);
function run(env, ...args) {
  return execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    env: {
      ...process.env,
      ...env,
      GIT_OPTIONAL_LOCKS: "0",
      LC_ALL: "C",
      GIT_NO_LAZY_FETCH: "1",
    },
  });
}
try {
  cwd = git("rev-parse", "--show-toplevel").slice(0, -1);
} catch {
  console.error(t.repo);
  process.exit(1);
}

// Keep both the synthetic index and new blobs outside the repository.
function snapshot(context) {
  const gitPath = (name) =>
    git("rev-parse", "--path-format=absolute", "--git-path", name).slice(0, -1);
  const index = gitPath("index");
  const objects = gitPath("objects");
  const dir = mkdtempSync(join(tmpdir(), "stageleaf-"));
  try {
    const env = {
      GIT_INDEX_FILE: join(dir, "index"),
      GIT_OBJECT_DIRECTORY: dir,
      GIT_ALTERNATE_OBJECT_DIRECTORIES: [
        JSON.stringify(objects),
        process.env.GIT_ALTERNATE_OBJECT_DIRECTORIES,
      ]
        .filter(Boolean)
        .join(process.platform === "win32" ? ";" : ":"),
    };
    if (existsSync(index)) copyFileSync(index, env.GIT_INDEX_FILE);
    run(
      env,
      "-c",
      "core.splitIndex=false",
      "-c",
      "core.hooksPath=" + join(dir, "no-hooks"),
      "-c",
      "core.fsmonitor=false",
      "add",
      "-A",
      "--",
      ".",
    );
    return diff(env, context);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
function diff(env, context) {
  return run(
    env,
    "diff",
    "--cached",
    "--raw",
    "--no-abbrev",
    "-z",
    "-p",
    "-M",
    "--no-ext-diff",
    "--no-textconv",
    "--no-color",
    "--submodule=short",
    "--src-prefix=a/",
    "--dst-prefix=b/",
    "-U" + context,
    "--",
  );
}
function review(context) {
  const raw = staged ? diff({}, context) : snapshot(context);
  const files = [];
  if (raw) {
    const split = raw.indexOf("\0\0");
    const fields = raw.slice(0, split).split("\0");
    const patches = raw
      .slice(split + 2, -1)
      .split(/^diff --git /m)
      .slice(1);
    for (let i = 0; i < fields.length;) {
      const meta = fields[i++];
      const status = meta.split(" ").at(-1)[0];
      const old = fields[i++],
        path = status === "R" ? fields[i++] : old;
      const patch = patches[files.length]?.replace(/\n$/, "");
      if (!patch || !meta.startsWith(":")) throw Error(t.patch);
      const key = createHash("sha256")
        .update(JSON.stringify([cwd, meta, old, path]))
        .digest("hex");
      const start = patch.search(/^@@ /m);
      files.push({
        key,
        path,
        old,
        status,
        lines: start < 0 ? [] : patch.slice(start).split("\n"),
        info: patch
          .split("\n")
          .slice(1)
          .filter((l) =>
            /^(old mode|new mode|Binary files|similarity index)/.test(l),
          )
          .join(" · "),
      });
    }
    if (files.length !== patches.length) throw Error(t.mismatch);
  }
  return JSON.stringify({ repo: basename(cwd), staged, files });
}
const assets = new Map(
  ["index.html", "locales.js", "app.js", "style.css"].map((name) => [
    name,
    readFileSync(new URL("./web/" + name, import.meta.url)),
  ]),
);
assets.set(
  "highlight.js",
  readFileSync(
    new URL(import.meta.resolve("@highlightjs/cdn-assets/highlight.min.js")),
  ),
);
const prefix = "/" + randomUUID() + "/";
let host;
const server = createServer((req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; frame-ancestors 'none'; base-uri 'none'",
  );
  res.setHeader("Referrer-Policy", "no-referrer");
  if (
    req.headers.host === host &&
    req.method === "GET" &&
    req.url.startsWith(prefix)
  ) {
    const name = req.url.slice(prefix.length) || "index.html";
    if (assets.has(name)) {
      res.setHeader(
        "Content-Type",
        { html: "text/html", css: "text/css", js: "text/javascript" }[
          name.split(".").at(-1)
        ] + "; charset=utf-8",
      );
      return res.end(assets.get(name));
    }
    if (/^diff-(3|15|100)$/.test(name)) {
      res.setHeader("Content-Type", "application/json");
      try {
        return res.end(review(name.slice(5)));
      } catch (e) {
        console.error(e.message);
        res.statusCode = 500;
        return res.end("{}");
      }
    }
  }
  res.writeHead(404).end();
});
function listen(port) {
  server.listen(port, "127.0.0.1");
}
server.once("error", (e) => {
  if (e.code === "EADDRINUSE") listen(0);
  else throw e;
});
server.on("listening", () => {
  host = "127.0.0.1:" + server.address().port;
  const url = "http://" + host + prefix;
  console.log("Stageleaf", url);
  if (!args.includes("--no-open"))
    spawn(
      process.platform === "darwin"
        ? "open"
        : process.platform === "win32"
          ? "explorer.exe"
          : "xdg-open",
      [url],
      { stdio: "ignore" },
    ).on("error", () => console.log(t.open));
});
listen(4876);
