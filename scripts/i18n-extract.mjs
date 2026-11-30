// Lists English UI strings that need a Russian translation (keys of src/i18n/ru*.ts).
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

const keys = new Map();
const add = (text, where) => { if (/[A-Za-z]{2,}/.test(text) && !keys.has(text)) keys.set(text, where); };
function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
}
const DATA_PROPS = new Set(["tooltip", "detail", "label", "description", "title", "message", "summary"]);
const dataFiles = new Set(["src/configHelp.ts", "src/settings.ts", "src/balancedRandomMap.ts", "src/displayNames.ts", "src/spellCatalog.ts", "src/components/builder/banCatalogs.ts", "src/zoneHints.ts", "src/components/zoneHoverContent.ts", "src/analysis/templateAnalysis.ts"]);
const messageFiles = new Set(["src/design/validation.ts", "src/settings.ts", "src/rmgDiagnostics.ts", "src/analysis/templateAnalysis.ts", "src/design/conversion.ts", "src/types.ts", "src/hooks/useBuilderJsonWorkflow.ts"]);
for (const file of walk("src").filter((f) => /\.(ts|tsx)$/.test(f) && !f.includes("/community/") && !f.includes("/i18n/"))) {
  const src = fs.readFileSync(file, "utf8");
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  (function visit(n) {
    if (ts.isCallExpression(n) && n.expression.getText(sf) === "t" && n.arguments[0] && (ts.isStringLiteral(n.arguments[0]) || ts.isNoSubstitutionTemplateLiteral(n.arguments[0]))) add(n.arguments[0].text, file);
    if (dataFiles.has(file) && ts.isPropertyAssignment(n) && (ts.isStringLiteral(n.initializer)) && DATA_PROPS.has(n.name.getText(sf).replace(/"/g, ""))) add(n.initializer.text, file);
    if (messageFiles.has(file) && ts.isCallExpression(n) && /\.(push|unshift)$|^(add|error|warn|info|finding)\w*$/.test(n.expression.getText(sf)) ) {
      for (const a of n.arguments) if (ts.isStringLiteral(a)) add(a.text, file);
    }
    if (messageFiles.has(file) && ts.isNewExpression(n) && n.expression.getText(sf) === "Error" && n.arguments?.[0] && ts.isStringLiteral(n.arguments[0])) add(n.arguments[0].text, file);
    if (messageFiles.has(file) && ts.isPropertyAssignment(n) && ts.isStringLiteral(n.initializer) && ["message", "title", "detail", "label"].includes(n.name.getText(sf))) add(n.initializer.text, file);
    ts.forEachChild(n, visit);
  })(sf);
}
const existing = fs.existsSync("src/i18n/ru-keys.json") ? JSON.parse(fs.readFileSync("src/i18n/ru-keys.json", "utf8")) : {};
const out = {};
for (const [k, where] of keys) out[k] = where;
fs.writeFileSync(process.argv[2] ?? "/tmp/i18n-keys.json", JSON.stringify(out, null, 1));
console.log("keys:", keys.size);
