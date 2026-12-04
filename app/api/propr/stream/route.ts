import { forbiddenResponse, verifyLanAccess } from "@/lib/auth/api-guard";
import { loadProprCredentials } from "@/lib/propr/runtime-config";
import { getProprWsHub } from "@/lib/propr/ws-hub";

export async function GET(req: Request): Promise<Response> {
  const auth = verifyLanAccess(req);
  if (!auth.authorized) {
    return forbiddenResponse("Propr live stream yêu cầu localhost hoặc LAN PIN.");
  }

  const creds = loadProprCredentials();
  if (!creds) {
    return Response.json(
      { ok: false, success: false, error: "Propr API Key chưa được cấu hình.", code: "PROPR_NOT_CONFIGURED" },
      { status: 400 },
    );
  }

  const encoder = new TextEncoder();
  let cleanup: (() => void) | null = null;
  let heartbeatTimer: ReturnType<typeof setInterval> | null = null;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;

      const safeClose = () => {
        if (closed) return;
        closed = true;
        if (heartbeatTimer) {
          clearInterval(heartbeatTimer);
          heartbeatTimer = null;
        }
        if (cleanup) {
          cleanup();
          cleanup = null;
        }
        try {
          controller.close();
        } catch {
          // already closed
        }
      };

      const send = (chunk: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          safeClose();
        }
      };

      const hub = getProprWsHub();
      cleanup = hub.subscribe((event) => {
        send(`data: ${JSON.stringify(event)}\n\n`);
      });

      heartbeatTimer = setInterval(() => {
        send(`: heartbeat ${Date.now()}\n\n`);
      }, 15_000);
      heartbeatTimer.unref?.();

      req.signal?.addEventListener("abort", safeClose, { once: true });
    },
    cancel() {
      if (heartbeatTimer) {
        clearInterval(heartbeatTimer);
        heartbeatTimer = null;
      }
      if (cleanup) {
        cleanup();
        cleanup = null;
      }
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
