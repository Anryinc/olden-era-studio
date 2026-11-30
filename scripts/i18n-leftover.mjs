import fs from "node:fs"; import ts from "typescript";
for (const file of process.argv.slice(2)) {
  const src = fs.readFileSync(file, "utf8");
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const out = [];
  (function visit(n) {
    if ((ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) && /[A-Za-z]{3,}\s+[A-Za-z]{2,}/.test(n.text)) {
      const p = n.parent;
      const isT = ts.isCallExpression(p) && p.expression.getText(sf) === "t";
      const isImport = ts.isImportDeclaration(p);
      const attr = ts.isJsxAttribute(p) ? p.name.getText(sf) : "";
      if (!isT && !isImport && attr !== "className") out.push(`${sf.getLineAndCharacterOfPosition(n.getStart()).line+1}: ${n.text.slice(0,90)}`);
    }
    if (ts.isTemplateExpression(n)) out.push(`${sf.getLineAndCharacterOfPosition(n.getStart()).line+1}: TPL ${n.getText(sf).slice(0,100)}`);
    ts.forEachChild(n, visit);
  })(sf);
  if (out.length) console.log("## " + file + "\n" + out.join("\n"));
}
