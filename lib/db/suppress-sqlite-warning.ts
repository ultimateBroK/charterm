/**
 * Global Node.js runtime warning filter and server environment shim.
 * - Filters experimental warnings: node:sqlite and experimental localStorage (Node 26+).
 * - Filters deprecation notices: DEP0040 (punycode) and DEP0169 (url.parse).
 * - Safely defines globalThis.localStorage as undefined in server environments
 *   so checks like `typeof localStorage !== 'undefined'` evaluate to false without
 *   triggering Node's experimental localStorage getter warning.
 */
const MARK = "__chartermWarningFilter";

type ProcessWithMark = typeof process & {
  [MARK]?: boolean;
  __chartermSqliteWarningFilter?: boolean;
};

if (
  typeof window === "undefined" &&
  typeof process !== "undefined" &&
  !process.env.LOCALSTORAGE_FILE
) {
  try {
    Object.defineProperty(globalThis, "localStorage", {
      value: undefined,
      configurable: true,
      writable: true,
    });
  } catch {
    // Ignore if already restricted
  }
}

if (typeof process !== "undefined" && typeof process.emitWarning === "function") {
  const proc = process as ProcessWithMark;
  if (!proc[MARK]) {
    proc[MARK] = true;
    proc.__chartermSqliteWarningFilter = true;
    const original = process.emitWarning.bind(process);
    process.emitWarning = ((warning: string | Error, ...args: unknown[]) => {
      let code: string | undefined;
      if (typeof warning === "object" && warning !== null && "code" in warning) {
        const codeVal = warning.code;
        code = typeof codeVal === "string" ? codeVal : undefined;
      } else if (typeof args[1] === "string" && args[1].startsWith("DEP")) {
        code = args[1];
      } else if (typeof args[0] === "string" && args[0].startsWith("DEP")) {
        code = args[0];
      }

      const message =
        typeof warning === "string"
          ? warning
          : warning instanceof Error
            ? warning.message
            : String(warning ?? "");

      if (
        code === "ERR_EXPERIMENTAL_LOCALSTORAGE" ||
        code === "DEP0040" ||
        code === "DEP0169" ||
        message.includes("SQLite is an experimental feature") ||
        message.includes("localStorage is not available") ||
        message.includes("--localstorage-file") ||
        message.includes("punycode") ||
        message.includes("url.parse")
      ) {
        return;
      }
      return (original as (...a: unknown[]) => void)(warning, ...args);
    }) as typeof process.emitWarning;
  }
}
