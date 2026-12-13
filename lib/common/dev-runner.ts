export interface RustServerResolutionOpts {
  releaseExists: boolean;
  debugExists: boolean;
}

export function resolveRustServerCommand(opts: RustServerResolutionOpts): string[] {
  if (opts.releaseExists) return ["./target/release/charterm_server"];
  if (opts.debugExists) return ["./target/debug/charterm_server"];
  return ["cargo", "run", "--bin", "charterm_server"];
}

export function buildDevProxyEnv(opts: {
  rustPort: number;
  baseEnv: NodeJS.ProcessEnv;
}): Record<string, string | undefined> {
  return {
    ...opts.baseEnv,
    CHARTERM_API_PROXY: `http://127.0.0.1:${opts.rustPort}`,
  };
}

export async function isRustServerHealthy(
  baseUrl: string,
  timeoutMs = 500,
): Promise<boolean> {
  try {
    const res = await fetch(`${baseUrl}/healthz`, {
      signal: AbortSignal.timeout(timeoutMs),
    });
    return res.ok;
  } catch {
    return false;
  }
}
