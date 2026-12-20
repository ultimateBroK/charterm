export interface RustServerResolutionOpts {
  releaseExists: boolean;
  debugExists: boolean;
  platform?: NodeJS.Platform;
}

export function rustServerBinaryName(platform: NodeJS.Platform = process.platform): string {
  return platform === "win32" ? "charterm_server.exe" : "charterm_server";
}

export function resolveRustServerCommand(opts: RustServerResolutionOpts): string[] {
  const bin = rustServerBinaryName(opts.platform);
  if (opts.releaseExists) return [`./target/release/${bin}`];
  if (opts.debugExists) return [`./target/debug/${bin}`];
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
