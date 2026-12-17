# Stageleaf

**English** · [简体中文](https://github.com/suedar/stageleaf/blob/main/docs/README.zh-CN.md) · **[Live Demo](https://suedar.github.io/stageleaf/)** · [npm](https://www.npmjs.com/package/stageleaf)

Review local Git changes in your browser before you commit. Run `stageleaf` to see all your changes in one continuous diff, including new files. No staging required.

To try the demo offline, open [docs/index.html](https://github.com/suedar/stageleaf/blob/main/docs/index.html) locally after cloning the repository. It includes seven fictional changes to a blog called Fieldnotes. The interface follows your browser language (Simplified Chinese for Chinese locales, English otherwise). Use the toolbar language button to switch. Your browser remembers the choice for this origin. CLI messages follow your terminal locale.

## Quick start

With Node.js 20+ and Git installed, run this from the repository you want to review.

```sh
npx stageleaf
```

### Run from source

```sh
git clone https://github.com/suedar/stageleaf.git
cd stageleaf
npm ci
npm start -- /path/to/your/repository
```

Stageleaf opens your browser automatically. Add `--no-open` to print the local URL without opening a browser. Press `Ctrl+C` in the terminal to stop the server.

## Choose what to review

| Command | What you see |
| --- | --- |
| `npx stageleaf` | The difference between `HEAD` and your working tree, including staged edits, unstaged edits, and new files that Git doesn't ignore. |
| `npx stageleaf --staged` | The difference between `HEAD` and your Git index. Use this to check what your next commit will contain. |

If you stage a line and then edit it again, the default view shows the latest version on disk. If the second edit restores the original line, it disappears from the default diff but remains visible in `--staged`. Both modes work before your first commit.

## Review a diff

- Press `/` to search file paths. Select a file in the tree to jump to its diff.
- In split view, the left side shows the baseline and the right side shows the version you're reviewing. Switch to unified view or choose 3, 15, or 100 lines of context. Stageleaf pairs changed lines in order and highlights the text between their common prefix and suffix.
- Click a file heading to collapse it. Check **Viewed** to mark it as reviewed and collapse it. Select **Unreviewed only** to focus on the remaining files.
- Save your edits, then click **↻** to refresh. Review marks live in your browser's local storage, keyed by repository, path, and Git object IDs. A changed file needs a fresh review. Progress is separate across browsers and ports.

## How local review works

The server listens on `127.0.0.1` and uses port `4876` when available. If that port is busy, it picks another one. Keep the randomized review URL private and avoid exposing the port.

The default mode runs `git add -A` with a temporary index and object directory, then removes them after generating the diff. Your actual staging area stays intact. Git clean filters such as Git LFS can run and create their own caches. Use Stageleaf only with trusted repositories.

Stageleaf reads text as UTF-8 and shows summaries for binary files. Git output is limited to 64 MiB. Large patches can slow down the browser. Merge conflict resolution is currently unsupported.

## Development

Run `npm test` to execute the integration tests in temporary Git repositories.

### Build and publish the demo

Run `npm ci` and `npm run demo` after changing the interface or the fixtures in [demo.js](https://github.com/suedar/stageleaf/blob/main/demo.js). Commit the regenerated [docs/index.html](https://github.com/suedar/stageleaf/blob/main/docs/index.html) alongside your changes. The generator compares only the built-in examples. The resulting page includes all styles, scripts, and sample diffs in one file.

Upload the HTML file to any static host. For GitHub Pages, go to **Settings → Pages**, choose **Deploy from a branch**, select the branch containing the demo and the **/docs** folder, then save.

## License

[MIT](https://github.com/suedar/stageleaf/blob/main/LICENSE)
