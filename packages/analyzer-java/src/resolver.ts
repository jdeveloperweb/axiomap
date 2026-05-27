import path from 'node:path';
import type { JavaRawImport } from './import-parser.js';

/** Source roots tried for resolution (Maven/Gradle conventions + repo root). */
export const SOURCE_ROOTS = ['', 'src/main/java', 'src/test/java'] as const;

export interface JavaResolverContext {
  /** Repo-relative POSIX paths of all known Java files. */
  knownFiles: ReadonlySet<string>;
}

export interface JavaResolution {
  /** Resolved internal file(s). Wildcards may resolve to several. */
  resolvedPaths: string[];
  isExternal: boolean;
  packageName?: string;
}

/**
 * Resolves a Java import to internal file(s) (`<root>/<fqn-as-path>.java`) or
 * marks it external. Wildcard imports resolve to the internal classes in the
 * package; static and nested-class imports drop trailing segments until a
 * `.java` file is found.
 */
export function resolveJavaImport(
  imp: JavaRawImport,
  context: JavaResolverContext,
): JavaResolution {
  if (imp.wildcard) {
    const packageDir = imp.path.replace(/\./g, '/');
    const resolvedPaths = filesInPackage(packageDir, context.knownFiles);
    return resolvedPaths.length > 0
      ? { resolvedPaths, isExternal: false }
      : { resolvedPaths: [], isExternal: true, packageName: packagePrefix(imp.path) };
  }

  // Static imports reference a member; the class is the path without it.
  const classFqn = imp.isStatic ? dropLast(imp.path) : imp.path;
  const resolved = resolveClass(classFqn, context.knownFiles);
  if (resolved) return { resolvedPaths: [resolved], isExternal: false };

  return { resolvedPaths: [], isExternal: true, packageName: packagePrefix(imp.path) };
}

/** Tries `<root>/<class>.java`, dropping trailing segments for nested classes. */
function resolveClass(
  classFqn: string,
  knownFiles: ReadonlySet<string>,
): string | undefined {
  let segments = classFqn.split('.');
  while (segments.length >= 1) {
    const candidate = `${segments.join('/')}.java`;
    for (const root of SOURCE_ROOTS) {
      const file = root ? path.posix.join(root, candidate) : candidate;
      if (knownFiles.has(file)) return file;
    }
    segments = segments.slice(0, -1);
  }
  return undefined;
}

/** Direct `.java` children of a package directory, across source roots. */
function filesInPackage(
  packageDir: string,
  knownFiles: ReadonlySet<string>,
): string[] {
  const out: string[] = [];
  for (const root of SOURCE_ROOTS) {
    const dir = root ? path.posix.join(root, packageDir) : packageDir;
    const prefix = `${dir}/`;
    for (const file of knownFiles) {
      if (!file.startsWith(prefix) || !file.endsWith('.java')) continue;
      const rest = file.slice(prefix.length);
      if (!rest.includes('/')) out.push(file);
    }
  }
  return [...new Set(out)].sort();
}

function dropLast(fqn: string): string {
  const segments = fqn.split('.');
  return segments.slice(0, -1).join('.');
}

/** Groups external imports by their first two package segments. */
function packagePrefix(fqn: string): string {
  const segments = fqn.split('.');
  return segments.slice(0, 2).join('.') || fqn;
}
