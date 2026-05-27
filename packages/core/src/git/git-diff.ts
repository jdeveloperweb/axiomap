import { execFileSync } from 'node:child_process';
import { AxioMapError } from '../errors.js';
import { toPosix } from '../paths.js';

/** Runs a git command in `cwd` and returns stdout. Injectable for testing. */
export type GitRunner = (args: string[], cwd: string) => string;

const defaultGitRunner: GitRunner = (args, cwd) =>
  execFileSync('git', args, { cwd, encoding: 'utf8' });

export interface ChangedFilesOptions {
  rootPath: string;
  base: string;
  head: string;
  run?: GitRunner;
}

/**
 * Returns the repo-relative POSIX paths changed between `base` and `head`,
 * using `git diff --name-only base...head` (changes on `head` since the merge
 * base). Deterministic: results are sorted.
 */
export function getChangedFiles(options: ChangedFilesOptions): string[] {
  const run = options.run ?? defaultGitRunner;
  const args = ['diff', '--name-only', `${options.base}...${options.head}`];

  let stdout: string;
  try {
    stdout = run(args, options.rootPath);
  } catch (error) {
    throw new AxioMapError(`git ${args.join(' ')} failed.`, 'GIT_DIFF_FAILED', {
      cause: error,
    });
  }

  return stdout
    .split(/\r?\n/)
    .map((line) => toPosix(line.trim()))
    .filter((line) => line.length > 0)
    .sort();
}
