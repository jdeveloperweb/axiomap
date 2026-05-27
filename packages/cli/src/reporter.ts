import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import {
  AxioMapError,
  renderJsonReport,
  renderMarkdownReport,
  toPosix,
  type Grade,
  type LoadedConfig,
  type ScanResult,
} from '@axiomap/core';
import type { Ui } from './ui.js';

/**
 * Writes the configured report formats to disk and returns the repo-relative
 * POSIX paths written, for display in the summary.
 */
export function writeReports(
  loaded: LoadedConfig,
  result: ScanResult,
  outputOverride: string | undefined,
  ui: Ui,
): string[] {
  const { rootPath, config } = loaded;
  const reportsDir = resolve(rootPath, config.output.reportsDir);
  const written: string[] = [];

  const writeFile = (absolutePath: string, contents: string): void => {
    try {
      mkdirSync(dirname(absolutePath), { recursive: true });
      writeFileSync(absolutePath, contents, 'utf8');
    } catch (error) {
      throw new AxioMapError(
        `Failed to write report to ${toPosix(absolutePath)}.`,
        'REPORT_WRITE_FAILED',
        { cause: error },
      );
    }
    written.push(toPosix(relative(rootPath, absolutePath)));
    ui.debug(`wrote ${toPosix(absolutePath)}`);
  };

  if (config.output.format.includes('markdown')) {
    const target = outputOverride
      ? isAbsolute(outputOverride)
        ? outputOverride
        : resolve(rootPath, outputOverride)
      : join(reportsDir, 'latest.md');
    writeFile(target, renderMarkdownReport(result));
  }

  if (config.output.format.includes('json')) {
    writeFile(join(reportsDir, 'latest.json'), renderJsonReport(result));
  }

  return written;
}

/** Prints the human-readable scan summary (TDD §6.3). */
export function printScanSummary(
  result: ScanResult,
  written: string[],
  ui: Ui,
): void {
  const { colors } = ui;
  const { snapshot, config, health } = result;
  const m = snapshot.metrics;
  const languages =
    snapshot.languageProfiles.map((p) => `${p.language} (${p.fileCount})`).join(', ') ||
    'unknown';

  ui.print(colors.bold('AxioMap Scan'));
  ui.print();
  ui.print(`Project: ${config.project.name}`);
  ui.print(`Languages: ${languages}`);
  ui.print(`Files analyzed: ${m.filesAnalyzed}`);
  ui.print(`Modules detected: ${m.modulesDetected}`);
  ui.print(`Edges detected: ${m.edgesDetected}`);
  ui.print(`Circular dependencies: ${countColor(m.circularDependencies, ui)}`);
  ui.print(`Boundary violations: ${countColor(m.boundaryViolations, ui)}`);
  ui.print(`Critical files without tests: ${countColor(m.criticalFilesWithoutTests, ui)}`);
  ui.print(`Architecture health: ${gradeColor(health.score, health.grade, ui)}`);

  if (written.length > 0) {
    ui.print();
    ui.print('Generated:');
    for (const path of written) ui.print(`- ${path}`);
  }
}

function countColor(count: number, ui: Ui): string {
  const text = String(count);
  return count > 0 ? ui.colors.yellow(text) : ui.colors.green(text);
}

function gradeColor(score: number, grade: Grade, ui: Ui): string {
  const text = `${score}/100 (${grade})`;
  if (score >= 80) return ui.colors.green(text);
  if (score >= 60) return ui.colors.yellow(text);
  return ui.colors.red(text);
}

/** Prints the JSON report to stdout. */
export function printJson(result: ScanResult, ui: Ui): void {
  ui.print(renderJsonReport(result).trimEnd());
}
