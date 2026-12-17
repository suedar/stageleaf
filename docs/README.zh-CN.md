# Stageleaf

[English](../README.md) · **简体中文** · **[在线体验](https://suedar.github.io/stageleaf/)** · [npm](https://www.npmjs.com/package/stageleaf)

无需手动暂存。默认比较 HEAD 和当前工作区，包含已暂存、未暂存以及 Git 未忽略的新文件。部分暂存时显示最终内容，已抵消的修改不会出现。支持首次提交前的仓库。

运行 `npx stageleaf --staged` 只查看将要提交的内容。

## 快速开始

需要 Node.js 20+ 和 Git。在要评审的 Git 仓库中运行以下命令。

```sh
npx stageleaf
```

默认打开浏览器，传入 `--no-open` 可只打印地址。按 Ctrl+C 停止。

### 从源码运行

```sh
git clone https://github.com/suedar/stageleaf.git
cd stageleaf
npm ci
npm start -- /path/to/your/repository
```

## 评审

界面默认跟随浏览器语言，中文环境使用简体中文，其他环境使用英文。点击工具栏的 EN 或中文按钮即可切换，浏览器会按站点和端口记住选择。命令行提示跟随终端语言。

- 左侧文件树定位文件，按 / 搜索路径。双栏左侧是提交基线，右侧默认是工作区内容。
- 点击文件名折叠，选择 3、15、100 行上下文，或切换单栏。成对修改按顺序对齐，高亮共同前后缀之间的变化。
- 勾选「已查看」自动折叠。进度按仓库、路径和 Git 对象保存在当前浏览器的 localStorage。不同端口不共享进度。
- 保存文件后点击 ↻ 更新。已查看标记只用于个人记录，不会提交或更改文件。

## 边界与开发

服务仅监听 127.0.0.1，优先使用 4876 端口，占用时自动换端口。请勿分享带随机路径的访问链接或将端口公开。默认模式在临时索引和临时对象目录中执行 git add -A，结束后清理，不改动真实暂存区。Git clean 过滤器（如 LFS）可能运行并产生额外缓存，仅在可信本地仓库运行。

文本按 UTF-8 解析，二进制仅显示摘要。Git 输出上限 64 MiB，大型补丁可能使浏览器卡顿。暂不支持冲突合并。运行 `npm test` 在临时仓库执行集成测试。

MIT

## 静态演示

直接打开 [docs/index.html](index.html) 即可离线体验。页面内嵌虚构博客 Fieldnotes 的 7 个文件变更、样式和高亮脚本。评审进度仅保存在访问者的浏览器中。

部署时可将 `docs/index.html` 上传到静态托管服务。使用 GitHub Pages 时，在仓库 Settings → Pages 中选择 Deploy from a branch，选择包含此文件的分支及 `/docs` 目录，保存即可。

修改界面或 `demo.js` 中的示例后，运行 `npm ci && npm run demo`，将更新后的 `docs/index.html` 一并提交。生成脚本仅对比内置示例，不读取当前仓库的 Git 变更。
