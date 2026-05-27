/**
 * Stable, machine-readable error codes. The CLI maps these to friendly
 * messages and exit codes; integrations can branch on them programmatically.
 */
export type AxioMapErrorCode =
  | 'CONFIG_NOT_FOUND'
  | 'CONFIG_INVALID'
  | 'SCAN_FAILED'
  | 'IMPORT_RESOLUTION_FAILED'
  | 'POLICY_EVALUATION_FAILED'
  | 'GIT_DIFF_FAILED'
  | 'REPORT_WRITE_FAILED'
  | 'UNSUPPORTED_LANGUAGE'
  | 'AI_NOT_ENABLED'
  | 'AI_KEY_MISSING'
  | 'AI_REQUEST_FAILED'
  | 'FEATURE_NOT_IMPLEMENTED';

export interface AxioMapErrorOptions {
  /** Underlying error or value that caused this error, for diagnostics. */
  readonly cause?: unknown;
}

/**
 * Base class for all errors intentionally raised by AxioMap.
 *
 * Carrying a stable `code` lets the CLI render a human-friendly message and
 * pick the right exit code without string-matching on `message`.
 */
export class AxioMapError extends Error {
  readonly code: AxioMapErrorCode;

  constructor(
    message: string,
    code: AxioMapErrorCode,
    options?: AxioMapErrorOptions,
  ) {
    super(message, options?.cause === undefined ? undefined : { cause: options.cause });
    this.name = 'AxioMapError';
    this.code = code;
  }
}

/** Raised when configuration is missing, unreadable or fails validation. */
export class ConfigError extends AxioMapError {
  constructor(
    message: string,
    code: Extract<AxioMapErrorCode, 'CONFIG_NOT_FOUND' | 'CONFIG_INVALID'> = 'CONFIG_INVALID',
    options?: AxioMapErrorOptions,
  ) {
    super(message, code, options);
    this.name = 'ConfigError';
  }
}

/** Raised when repository scanning or file discovery fails. */
export class ScanError extends AxioMapError {
  constructor(message: string, options?: AxioMapErrorOptions) {
    super(message, 'SCAN_FAILED', options);
    this.name = 'ScanError';
  }
}

/** Raised when source analysis (parsing, import resolution) fails. */
export class AnalyzerError extends AxioMapError {
  constructor(message: string, options?: AxioMapErrorOptions) {
    super(message, 'IMPORT_RESOLUTION_FAILED', options);
    this.name = 'AnalyzerError';
  }
}

/** Type guard for {@link AxioMapError} and its subclasses. */
export function isAxioMapError(value: unknown): value is AxioMapError {
  return value instanceof AxioMapError;
}
