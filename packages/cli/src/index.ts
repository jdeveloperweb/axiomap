import { buildProgram } from './program.js';

async function main(): Promise<void> {
  const program = buildProgram();

  // With no subcommand, show help instead of doing nothing.
  if (process.argv.length <= 2) {
    program.outputHelp();
    return;
  }

  await program.parseAsync(process.argv);
}

main().catch((error: unknown) => {
  // Last-resort handler; individual commands handle their own errors and exit
  // codes. Reaching here indicates an unexpected failure.
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`axiomap: ${message}\n`);
  process.exitCode = 2;
});
