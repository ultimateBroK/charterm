/**
 * node:sqlite is still experimental and emits a process warning on load/use.
 * Install this module before importing node:sqlite so the notice is filtered.
 * Only that specific message is swallowed; other warnings still surface.
 */
const MARK = "__chatLabSqliteWarningFilter";

type ProcessWithMark = typeof process & { [MARK]?: boolean };

const proc = process as ProcessWithMark;
if (!proc[MARK]) {
  proc[MARK] = true;
  const original = process.emitWarning.bind(process);
  process.emitWarning = ((warning: string | Error, ...args: unknown[]) => {
    const message =
      typeof warning === "string"
        ? warning
        : warning instanceof Error
          ? warning.message
          : String(warning);
    if (message.includes("SQLite is an experimental feature")) {
      return;
    }
    return (original as (...a: unknown[]) => void)(warning, ...args);
  }) as typeof process.emitWarning;
}
