// Only diff the fictional files below. Never inspect the checkout or its index.
import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const feed = `import { formatDate } from "./date";

export interface Story {
  id: string;
  title: string;
  publishedAt: string;
  tags: string[];
}

export function toCard(story: Story) {
  return {
    id: story.id,
    title: story.title,
    date: formatDate(story.publishedAt),
  };
}

export function getFeed(stories: Story[]) {
  return stories
    .slice(0, 10)
    .map(toCard);
}
`;
const fixtures = [
  [
    "src/lib/feed.ts",
    feed,
    feed
      .replace(
        "date: formatDate",
        "tags: story.tags.slice(0, 3),\n    date: formatDate",
      )
      .replace("stories: Story[]", "stories: Story[], tag?: string")
      .replace(
        ".slice(0, 10)",
        ".filter(story => !tag || story.tags.includes(tag))\n    .slice(0, 20)",
      ),
  ],
  [
    "src/components/StoryCard.tsx",
    `export function StoryCard({ story }) {
  return (
    <article>
      <h2>{story.title}</h2>
      <time>{story.date}</time>
    </article>
  );
}
`,
    `import { TagList } from "./TagList";

export function StoryCard({ story }) {
  return (
    <article className="story">
      <h2>{story.title}</h2>
      <TagList tags={story.tags} />
      <time>{story.date}</time>
    </article>
  );
}
`,
  ],
  [
    "src/components/TagList.tsx",
    "",
    `export function TagList({ tags }: { tags: string[] }) {
  if (!tags.length) return null;

  return (
    <nav className="tags" aria-label="文章标签">
      {tags.map(tag => (
        <a key={tag} href={"/?tag=" + encodeURIComponent(tag)}>
          #{tag}
        </a>
      ))}
    </nav>
  );
}
`,
  ],
  [
    "src/styles/feed.css",
    `.story {
  padding: 12px;
  border-bottom: 1px solid #eee;
}
`,
    `.story {
  padding: 16px;
  border-bottom: 1px solid #dde4e8;
}

.tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
`,
  ],
  ["src/legacy/limit.ts", "export const PAGE_SIZE = 10;\n", ""],
  [
    "tests/feed.test.ts",
    "",
    `import { expect, test } from "vitest";
import { getFeed } from "../src/lib/feed";

test("按标签筛选文章", () => {
  const story = {
    id: "1", title: "海边的植物",
    tags: ["自然"], publishedAt: "2026-07-01",
  };
  expect(getFeed([story], "自然")).toHaveLength(1);
  expect(getFeed([story], "摄影")).toHaveLength(0);
});
`,
  ],
  [
    "README.md",
    "# Fieldnotes\n\n每页展示 10 篇文章。\n",
    "# Fieldnotes\n\n每页展示 20 篇文章。\n点击文章标签即可筛选同类内容。\n",
  ],
];
const dir = mkdtempSync(join(tmpdir(), "stageleaf-demo-"));
const demo = {};
try {
  for (const context of [3, 15, 100]) {
    const files = fixtures.map(([path, before, after]) => {
      writeFileSync(join(dir, "before"), before);
      writeFileSync(join(dir, "after"), after);
      const result = spawnSync(
        "git",
        [
          "diff",
          "--no-index",
          "--no-color",
          "--no-ext-diff",
          "--no-textconv",
          "-U" + context,
          "before",
          "after",
        ],
        {
          cwd: dir,
          encoding: "utf8",
          env: {
            PATH: process.env.PATH,
            GIT_CONFIG_NOSYSTEM: "1",
            GIT_CONFIG_GLOBAL: "/dev/null",
          },
        },
      );
      const start = result.stdout?.search(/^@@ /m);
      if (result.status !== 1 || !(start >= 0))
        throw Error(result.stderr || "Demo diff failed");
      return {
        path,
        old: path,
        key: "stageleaf-demo-v1:" + path,
        status: !before ? "A" : !after ? "D" : "M",
        lines: result.stdout.slice(start, -1).split("\n"),
      };
    });
    demo[context] = { repo: "fieldnotes", files };
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
const read = (path) => readFileSync(path, "utf8");
const lib = "node_modules/@highlightjs/cdn-assets/";
const script = (code) =>
  "<script>" + code.replaceAll(/<\/script/gi, "<\\/script") + "</script>";
const html = read("web/index.html")
  .replace('<script src="locales.js"></script>', () =>
    script(read("web/locales.js")),
  )
  .replace(
    /<link rel="stylesheet".*?\/>/,
    () => "<style>" + read("web/style.css") + "</style>",
  )
  .replace('<script src="highlight.js"></script>', () =>
    script(
      "/*" + read(lib + "LICENSE") + "*/\n" + read(lib + "highlight.min.js"),
    ),
  )
  .replace('<script src="app.js"></script>', () =>
    script(
      "window.stageleafDemo=" +
        JSON.stringify(demo) +
        ";\n" +
        read("web/app.js"),
    ),
  );
mkdirSync("docs", { recursive: true });
writeFileSync("docs/index.html", html);
