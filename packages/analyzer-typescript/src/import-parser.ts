import ts from 'typescript';
import type { ExportSymbol, ImportKind } from '@axiomap/core';

/** A raw import/export edge specifier extracted from source, before resolution. */
export interface RawImport {
  /** The module specifier exactly as written, e.g. `./x` or `react`. */
  rawSpecifier: string;
  kind: ImportKind;
}

export interface ParsedModule {
  imports: RawImport[];
  exports: ExportSymbol[];
}

function scriptKindFor(fileName: string): ts.ScriptKind {
  if (fileName.endsWith('.tsx')) return ts.ScriptKind.TSX;
  if (fileName.endsWith('.jsx')) return ts.ScriptKind.JSX;
  if (/\.[mc]?js$/.test(fileName)) return ts.ScriptKind.JS;
  return ts.ScriptKind.TS;
}

/**
 * Parses a single TypeScript/JavaScript source string and extracts its import
 * and export edges using the TypeScript parser (no type-checking, no program —
 * fast and dependency-light).
 *
 * Recognizes static imports, type-only imports, re-exports, `export *` and
 * dynamic `import()` calls (TDD §17.2).
 */
export function parseModule(fileName: string, source: string): ParsedModule {
  const sourceFile = ts.createSourceFile(
    fileName,
    source,
    ts.ScriptTarget.Latest,
    /* setParentNodes */ true,
    scriptKindFor(fileName),
  );

  const imports: RawImport[] = [];
  const exports: ExportSymbol[] = [];

  const visit = (node: ts.Node): void => {
    // import ... from 'x'  /  import 'x'
    if (ts.isImportDeclaration(node)) {
      const specifier = literalText(node.moduleSpecifier);
      if (specifier !== undefined) {
        const typeOnly = node.importClause?.isTypeOnly ?? false;
        imports.push({ rawSpecifier: specifier, kind: typeOnly ? 'type-only' : 'static' });
      }
    }

    // export { a } from 'x'  /  export * from 'x'  /  export { a }
    else if (ts.isExportDeclaration(node)) {
      const specifier = node.moduleSpecifier
        ? literalText(node.moduleSpecifier)
        : undefined;
      if (specifier !== undefined) {
        imports.push({
          rawSpecifier: specifier,
          kind: node.isTypeOnly ? 'type-only' : 'static',
        });
      }
      collectExportClause(node, specifier, exports);
    }

    // dynamic import('x') — may appear anywhere in an expression
    else if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword
    ) {
      const arg = node.arguments[0];
      if (arg && ts.isStringLiteralLike(arg)) {
        imports.push({ rawSpecifier: arg.text, kind: 'dynamic' });
      }
    }

    // export const/function/class ...  /  export default ...
    else if (hasExportModifier(node)) {
      collectExportedDeclaration(node, exports);
    }

    ts.forEachChild(node, visit);
  };

  visit(sourceFile);
  return { imports, exports };
}

function literalText(node: ts.Expression): string | undefined {
  return ts.isStringLiteralLike(node) ? node.text : undefined;
}

function collectExportClause(
  node: ts.ExportDeclaration,
  fromSpecifier: string | undefined,
  exports: ExportSymbol[],
): void {
  if (!node.exportClause) {
    // export * from 'x'
    exports.push({ name: '*', ...(fromSpecifier ? { fromSpecifier } : {}) });
    return;
  }
  if (ts.isNamedExports(node.exportClause)) {
    for (const element of node.exportClause.elements) {
      exports.push({
        name: element.name.text,
        ...(fromSpecifier ? { fromSpecifier } : {}),
      });
    }
  } else if (ts.isNamespaceExport(node.exportClause)) {
    exports.push({
      name: node.exportClause.name.text,
      ...(fromSpecifier ? { fromSpecifier } : {}),
    });
  }
}

function hasExportModifier(node: ts.Node): boolean {
  return (
    ts.canHaveModifiers(node) &&
    (ts.getModifiers(node)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) ??
      false)
  );
}

function collectExportedDeclaration(node: ts.Node, exports: ExportSymbol[]): void {
  const isDefault =
    ts.canHaveModifiers(node) &&
    (ts.getModifiers(node)?.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword) ??
      false);

  if (isDefault) {
    exports.push({ name: 'default' });
    return;
  }

  if (ts.isVariableStatement(node)) {
    for (const decl of node.declarationList.declarations) {
      if (ts.isIdentifier(decl.name)) exports.push({ name: decl.name.text });
    }
    return;
  }

  if (
    (ts.isFunctionDeclaration(node) ||
      ts.isClassDeclaration(node) ||
      ts.isInterfaceDeclaration(node) ||
      ts.isTypeAliasDeclaration(node) ||
      ts.isEnumDeclaration(node)) &&
    node.name
  ) {
    exports.push({ name: node.name.text });
  }
}
