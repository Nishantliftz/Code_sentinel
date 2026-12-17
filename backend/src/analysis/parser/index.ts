import ts from "typescript";
import { createHash } from "node:crypto";
import { Source } from "../../validators";
import { ApiError } from "../../utils/errors";
export interface Parsed {
  imports: { specifier: string; line: number }[];
  classes: string[];
  functions: { name: string; line: number; hash: string; tokens: number }[];
  modules: string[];
}
export interface Parser {
  parse(file: Source): Parsed;
}
export const javascript: Parser = {
  parse({ path, content }) {
    const root = ts.createSourceFile(
      path,
      content,
      ts.ScriptTarget.Latest,
      true,
    );
    if (
      (root as unknown as { parseDiagnostics: ts.Diagnostic[] })
        .parseDiagnostics.length
    )
      throw new ApiError(422, "INVALID_SOURCE", "Syntax error in " + path);
    const result: Parsed = {
      imports: [],
      classes: [],
      functions: [],
      modules: [],
    };
    const line = (n: ts.Node) =>
      root.getLineAndCharacterOfPosition(n.getStart(root)).line + 1;
    function visit(n: ts.Node) {
      let ref: ts.Node | undefined;
      if (ts.isImportDeclaration(n) || ts.isExportDeclaration(n))
        ref = n.moduleSpecifier;
      if (ts.isExternalModuleReference(n)) ref = n.expression;
      if (
        ts.isCallExpression(n) &&
        (n.expression.kind === ts.SyntaxKind.ImportKeyword ||
          (ts.isIdentifier(n.expression) && n.expression.text === "require"))
      )
        ref = n.arguments[0];
      if (ref && ts.isStringLiteralLike(ref))
        result.imports.push({ specifier: ref.text, line: line(n) });
      if (ts.isClassDeclaration(n) || ts.isClassExpression(n))
        result.classes.push(n.name?.text ?? "anonymous");
      if (ts.isModuleDeclaration(n)) result.modules.push(n.name.text);
      if (
        (ts.isFunctionDeclaration(n) ||
          ts.isFunctionExpression(n) ||
          ts.isArrowFunction(n) ||
          ts.isMethodDeclaration(n)) &&
        n.body
      ) {
        const name =
          n.name?.getText(root) ??
          (ts.isVariableDeclaration(n.parent)
            ? n.parent.name.getText(root)
            : "anonymous");
        const scanner = ts.createScanner(
          ts.ScriptTarget.Latest,
          true,
          ts.LanguageVariant.Standard,
          n.body.getText(root),
        );
        const digest = createHash("sha256");
        let tokens = 0;
        while (scanner.scan() !== ts.SyntaxKind.EndOfFileToken) {
          tokens++;
          digest.update(scanner.getTokenText()).update("\0");
        }
        result.functions.push({
          name,
          line: line(n),
          tokens,
          hash: digest.digest("hex"),
        });
      }
      ts.forEachChild(n, visit);
    }
    visit(root);
    return result;
  },
};
