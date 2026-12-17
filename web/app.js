const $ = (s) => document.querySelector(s);
function el(tag, parent, text, cls) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  parent.append(n);
  return n;
}
let files = [],
  split = true,
  collapsed = false;
const main = $("main"),
  nav = $("nav");
function stats(n, list) {
  for (const [sign, cls] of [
    ["+", "add"],
    ["-", "del"],
  ]) {
    const count = list.reduce((sum, f) => sum + f[sign], 0);
    if (count) el("span", n, sign + count, cls);
  }
}
function renderLines(f) {
  const box = f.body;
  box.replaceChildren();
  if (!f.lines.length) {
    f.meta = el("div", box, f.info || t.metadata, "hunk");
    return;
  }
  const language = f.path.split(".").pop();
  let a,
    b,
    left = [],
    right = [];
  function cell(row, line, other) {
    const item = el(
      "div",
      row,
      null,
      line
        ? line.sign === "+"
          ? "plus"
          : line.sign === "-"
            ? "minus"
            : "same"
        : "blank",
    );
    if (!line) return;
    el("i", item, line.num);
    el("b", item, line.sign);
    const code = el("code", item);
    const t = line.text;
    if (other && t.length < 2000 && other.text.length < 2000) {
      let i = 0,
        j = 0,
        u = other.text;
      while (i < t.length && t[i] === u[i]) i++;
      while (
        j < Math.min(t.length, u.length) - i &&
        t.at(-1 - j) === u.at(-1 - j)
      )
        j++;
      code.append(t.slice(0, i));
      el("mark", code, t.slice(i, t.length - j));
      code.append(t.slice(t.length - j));
    } else if (t.length < 2000 && hljs.getLanguage(language)) {
      code.innerHTML = hljs.highlight(t, {
        language,
        ignoreIllegals: true,
      }).value;
    } else code.textContent = t;
  }
  function flush() {
    for (let i = 0; i < Math.max(left.length, right.length); i++) {
      const row = el("div", box, null, "row");
      cell(row, left[i], right[i]);
      cell(row, right[i], left[i]);
    }
    left = [];
    right = [];
  }
  for (const raw of f.lines) {
    const sign = raw[0];
    if (sign === "@") {
      flush();
      const m = raw.match(/^@@ -(\d+)(?:,\d+)? \+(\d+)/);
      a = Number(m[1]);
      b = Number(m[2]);
      el("div", box, raw, "hunk");
    } else if (sign === "\\") {
      flush();
      el("div", box, raw, "hunk");
    } else {
      const text = raw.slice(1);
      if (sign === " ") {
        flush();
        const row = el("div", box, null, split ? "row" : "single");
        cell(row, { sign, text, num: split ? a : a + " / " + b });
        if (split) cell(row, { sign, text, num: b });
        a++;
        b++;
      } else {
        const line = { text, sign, num: sign === "-" ? a++ : b++ };
        if (split) (sign === "-" ? left : right).push(line);
        else cell(el("div", box, null, "single"), line);
      }
    }
  }
  flush();
}
function expand(f, on) {
  f.body.hidden = !on;
  f.toggle.setAttribute("aria-expanded", String(on));
  f.toggle.setAttribute(
    "aria-label",
    (on ? t.collapse : t.expand) + " " + f.path,
  );
  if (on && !f.body.childNodes.length) renderLines(f);
}
function jump(f) {
  if (!f) return;
  expand(f, true);
  f.card.scrollIntoView({ block: "start" });
  nav.querySelector(".active")?.classList.remove("active");
  f.link.classList.add("active");
}
function filter() {
  nav.replaceChildren();
  const dirs = new Map([["", nav]]);
  const visible = files.filter((f) => {
    f.card.hidden =
      ($("#pending").checked && f.done) ||
      !f.path.toLowerCase().includes($("#search").value.toLowerCase());
    return !f.card.hidden;
  });
  for (const f of visible) {
    const parts = f.path.split("/"),
      name = parts.pop();
    let root = nav,
      path = "";
    for (const part of parts) {
      path += part + "/";
      if (!dirs.has(path)) {
        const d = el("details", root);
        d.open = true;
        el("span", el("summary", d), part, "name");
        dirs.set(path, d);
      }
      root = dirs.get(path);
    }
    const link = (f.link = el("button", root));
    link.title = f.path;
    el("span", link, f.done ? "✓" : f.status, f.done ? "add" : "status");
    el("span", link, name, "name");
    stats(link, [f]);
    link.onclick = () => jump(f);
  }
  updateProgress();
}
function updateProgress() {
  const visible = files.filter((f) => !f.card.hidden);
  const n = files.filter((f) => f.done).length;
  $("progress").max = files.length || 1;
  $("progress").value = n;
  $("#count").textContent = n + " / " + files.length;
  $("#next").disabled = !visible.some((f) => !f.done);
  $("#next").textContent = n === files.length && n ? t.complete : t.next;
  $("#empty").hidden = !!visible.length;
  $("#empty").textContent = !files.length
    ? staged
      ? t.emptyIndex
      : t.empty
    : n === files.length && $("#pending").checked
      ? t.allDone
      : t.noMatch;
}
function draw() {
  main.replaceChildren();
  el("div", main, null, "empty").id = "empty";
  for (const f of files) {
    const card = (f.card = el("article", main));
    const bar = el("section", card);
    f.toggle = el("button", bar, null, "file-toggle");
    f.toggle.innerHTML =
      '<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M5 3 L9 7 L5 11" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    const title = el(
      "button",
      bar,
      (f.old !== f.path ? f.old + " → " : "") + f.path,
      "path",
    );
    title.title = title.textContent;
    title.onclick = f.toggle.onclick = () => expand(f, f.body.hidden);
    stats(bar, [f]);
    if (f.info && f.lines.length) el("small", bar, f.info);
    el("div", bar, null, "space");
    const label = el("label", bar);
    const check = el("input", label);
    check.type = "checkbox";
    check.checked = f.done;
    f.caption = el("span", label, t.viewed);
    check.onchange = () => {
      f.done = check.checked;
      if (f.done) localStorage.setItem(f.key, "1");
      else localStorage.removeItem(f.key);
      expand(f, !f.done);
      filter();
    };
    f.body = el("div", card);
    expand(f, !collapsed && !f.done);
  }
  filter();
}
async function readDiff(context) {
  const res = await fetch("diff-" + context);
  if (!res.ok) throw Error("Git diff failed");
  return res.json();
}
async function load() {
  $("#refresh").disabled = true;
  try {
    $("#context").setAttribute(
      "aria-label",
      $("#context").selectedOptions[0].textContent,
    );
    const context = $("#context").value;
    const data = window.stageleafDemo?.[context] ?? (await readDiff(context));
    files = data.files;
    for (const f of files) {
      f.done = !!localStorage.getItem(f.key);
      for (const s of ["+", "-"])
        f[s] = f.lines.filter((l) => l.startsWith(s)).length;
    }
    staged = data.staged;
    failed = false;
    $("#repo").textContent = data.repo;
    updateSummary();
    draw();
  } catch (e) {
    console.error(e);
    failed = true;
    main.textContent = t.error;
    nav.replaceChildren();
    files = [];
  } finally {
    $("#refresh").disabled = false;
  }
}
$("#next").onclick = () => {
  const todo = files.filter((f) => !f.card.hidden && !f.done);
  jump(
    todo.find(
      (f) =>
        f.card.getBoundingClientRect().top >
        main.getBoundingClientRect().top + 20,
    ) || todo[0],
  );
};
$("#search").oninput = $("#pending").onchange = filter;
$("#refresh").onclick = $("#context").onchange = load;
$("#sidebar").onclick = () => ($("aside").hidden = !$("aside").hidden);
$("#mode").onclick = () => {
  split = !split;
  $("#mode").textContent = split ? t.mode : t.split;
  for (const f of files) {
    f.body.replaceChildren();
    if (!f.body.hidden) renderLines(f);
  }
};
$("#fold").onclick = () => {
  collapsed = !collapsed;
  $("#fold").textContent = collapsed ? t.unfold : t.fold;
  files.forEach((f) => expand(f, !collapsed));
};
document.onkeydown = (e) => {
  if (e.key === "/" && e.target !== $("#search")) {
    e.preventDefault();
    $("aside").hidden = false;
    $("#search").focus();
  }
};

let staged = false,
  failed = false;
const languageKey = "stageleaf.language";
let lang =
  localStorage.getItem(languageKey) ||
  (/^zh/i.test(navigator.language) ? "zh" : "en");
let t;
function updateSummary() {
  $("#scope").textContent = window.stageleafDemo
    ? t.demo
    : staged
      ? t.staged
      : t.scope;
  $("#stats").textContent = t.count(files.length);
  stats($("#stats"), files);
}
function translate() {
  t = window.stageleafLocales[lang] || window.stageleafLocales.en;
  document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
  document.title = "Stageleaf · " + (window.stageleafDemo ? t.demo : t.title);
  $("#language").textContent = lang === "zh" ? "EN" : "中文";
  $("#language").title = t.language;
  $("#sidebar").title = t.tree;
  $("#refresh").title = t.refresh;
  $("#search").placeholder = t.search + "     /";
  $("#search").setAttribute("aria-label", t.search);
  $("#pendingLabel").textContent = t.pending;
  for (const option of $("#context").options)
    option.textContent = t.context(option.value);
  $("#context").setAttribute(
    "aria-label",
    $("#context").selectedOptions[0].textContent,
  );
  $("#mode").textContent = split ? t.mode : t.split;
  $("#fold").textContent = collapsed ? t.unfold : t.fold;
  $("#next").textContent = t.next;
  if (!$("#empty")) {
    main.textContent = failed ? t.error : t.loading;
    return;
  }
  updateSummary();
  for (const f of files) {
    f.caption.textContent = t.viewed;
    f.toggle.setAttribute(
      "aria-label",
      (f.body.hidden ? t.expand : t.collapse) + " " + f.path,
    );
    if (f.meta && !f.info) f.meta.textContent = t.metadata;
  }
  updateProgress();
}
$("#language").onclick = () => {
  lang = lang === "zh" ? "en" : "zh";
  localStorage.setItem(languageKey, lang);
  translate();
};
translate();
load();
