/** A raw Java import, before resolution. */
export interface JavaRawImport {
  /** Fully-qualified path, e.g. `com.foo.Bar` or `com.foo` for wildcards. */
  path: string;
  /** True for `import com.foo.*;`. */
  wildcard: boolean;
  /** True for `import static com.foo.Bar.member;`. */
  isStatic: boolean;
}

export interface ParsedJavaFile {
  /** The file's own package (`package com.foo;`), if declared. */
  packageName?: string;
  imports: JavaRawImport[];
}

const PACKAGE_RE = /^\s*package\s+([\w.]+)\s*;/m;
const IMPORT_RE = /^\s*import\s+(static\s+)?([\w.]+)(\.\*)?\s*;/gm;

/**
 * Extracts the package declaration and import statements from Java source.
 * Java imports are fully-qualified, so no relative resolution is needed.
 * Comments are stripped first to avoid matching `import` inside them.
 */
export function parseJavaFile(source: string): ParsedJavaFile {
  const code = stripComments(source);

  const packageMatch = PACKAGE_RE.exec(code);
  const imports: JavaRawImport[] = [];

  IMPORT_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = IMPORT_RE.exec(code)) !== null) {
    imports.push({
      path: match[2] ?? '',
      wildcard: match[3] === '.*',
      isStatic: match[1] !== undefined,
    });
  }

  return {
    ...(packageMatch?.[1] ? { packageName: packageMatch[1] } : {}),
    imports,
  };
}

/** Removes line and block comments (good enough for import scanning). */
function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\/\/[^\n]*/g, ' ');
}
