// One-off codemod: wraps English UI strings in t() so they can be translated (see src/i18n).
// Usage: node scripts/i18n-wrap.mjs <files...>
import fs from "node:fs";
import ts from "typescript";

const ATTRS = new Set(["label", "title", "placeholder", "aria-label", "description", "help", "detail", "tooltip", "helpDetail", "confirmLabel", "message", "emptyLabel", "emptyMessage", "subtitle", "heading", "hint", "text"]);
const PROPS = new Set(["label", "title", "description", "message", "confirmLabel", "tooltip", "detail", "help", "hint", "emptyLabel", "subtitle", "heading", "summary"]);
const SKIP_PARENTS = new Set(["code", "kbd", "pre"]);
const hasWords = (s) => /[A-Za-z]{2,}/.test(s);

function jsxRendered(raw) {
  const lines = raw.split(/\r\n|\n|\r/);
  let last = 0;
  lines.forEach((l, i) => { if (/[^ \t]/.test(l)) last = i; });
  let out = "";
  lines.forEach((line, i) => {
    const isFirst = i === 0, isLast = i === lines.length - 1;
    let trimmed = line.replace(/\t/g, " ");
    if (!isFirst) trimmed = trimmed.replace(/^[ ]+/, "");
    if (!isLast) trimmed = trimmed.replace(/[ ]+$/, "");
    if (trimmed) {
      if (i !== last) trimmed += " ";
      out += trimmed;
    }
  });
  return out;
}

const q = (s) => JSON.stringify(s);
const ENTITIES = { amp: "&", apos: "'", quot: '"', lt: "<", gt: ">", nbsp: "\u00a0", mdash: "\u2014", ndash: "\u2013", hellip: "\u2026", times: "\u00d7", rarr: "\u2192", larr: "\u2190", middot: "\u00b7" };
function decodeEntities(s) {
  return s.replace(/&(#x?[0-9a-fA-F]+|\w+);/g, (m, name) => {
    if (name[0] === "#") return String.fromCodePoint(name[1] === "x" ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10));
    return ENTITIES[name] ?? m;
  });
}
let total = 0;
for (const file of process.argv.slice(2)) {
  const src = fs.readFileSync(file, "utf8");
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const edits = [];
  function parentTag(node) {
    let p = node.parent;
    if (p && ts.isJsxElement(p)) return p.openingElement.tagName.getText(sf);
    return "";
  }
  function visit(node) {
    if (ts.isJsxText(node)) {
      const raw = node.getFullText(sf);
      const rendered = jsxRendered(raw);
      if (rendered && hasWords(rendered) && !SKIP_PARENTS.has(parentTag(node))) {
        edits.push([node.pos, node.end, `{t(${q(decodeEntities(rendered))})}`]);
      }
    } else if (ts.isJsxAttribute(node) && node.initializer && ts.isStringLiteral(node.initializer)) {
      const name = node.name.getText(sf);
      if (ATTRS.has(name) && hasWords(node.initializer.text)) {
        edits.push([node.initializer.getStart(sf), node.initializer.getEnd(), `{t(${q(node.initializer.text)})}`]);
      }
    } else if (ts.isPropertyAssignment(node) && (ts.isStringLiteral(node.initializer) || ts.isNoSubstitutionTemplateLiteral(node.initializer))) {
      const name = node.name.getText(sf).replace(/["']/g, "");
      if (PROPS.has(name) && hasWords(node.initializer.text)) {
        edits.push([node.initializer.getStart(sf), node.initializer.getEnd(), `t(${q(node.initializer.text)})`]);
      }
    } else if (ts.isCallExpression(node)) {
      const callee = node.expression.getText(sf);
      if (/^toast(\.\w+)?$/.test(callee) || /set\w*(Error|Notice|Message)$/.test(callee)) {
        const arg = node.arguments[0];
        if (arg && (ts.isStringLiteral(arg) || ts.isNoSubstitutionTemplateLiteral(arg)) && hasWords(arg.text)) {
          edits.push([arg.getStart(sf), arg.getEnd(), `t(${q(arg.text)})`]);
        }
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(sf);
  if (edits.length === 0) continue;
  edits.sort((a, b) => b[0] - a[0]);
  let out = src;
  for (const [start, end, text] of edits) out = out.slice(0, start) + text + out.slice(end);
  if (!/import \{[^}]*\bt\b[^}]*\} from "@\/i18n"/.test(out)) {
    const lastImport = [...out.matchAll(/^import [\s\S]*?;\s*$/gm)].pop();
    const idx = lastImport ? lastImport.index + lastImport[0].length : 0;
    out = out.slice(0, idx) + `\nimport { t } from "@/i18n";` + out.slice(idx);
  }
  fs.writeFileSync(file, out);
  total += edits.length;
  console.log(`${file}: ${edits.length}`);
}
console.log("total", total);
