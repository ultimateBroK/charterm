import {
  getNeuralTtsStatus,
  synthesizeNeuralSpeech,
  warmNeuralTts,
} from "@/lib/audio/tts-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function parseLang(raw: string | null | undefined): "en" | "vi" {
  return raw === "vi" ? "vi" : "en";
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);

  if (searchParams.get("status") === "1") {
    const status = await getNeuralTtsStatus();
    return Response.json(status);
  }

  if (searchParams.get("warm") === "1") {
    const lang = parseLang(searchParams.get("lang"));
    try {
      const res = await warmNeuralTts(lang);
      return Response.json(res);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Warmup failed";
      return Response.json({ ok: false, error: message }, { status: 503 });
    }
  }

  const text = (searchParams.get("text") || "").trim();
  if (!text) {
    return Response.json({ error: "Missing text parameter" }, { status: 400 });
  }
  if (text.length > 240) {
    return Response.json({ error: "Text exceeds 240 characters" }, { status: 400 });
  }

  const lang = parseLang(searchParams.get("lang"));
  const voice = (searchParams.get("voice") || "").trim() || undefined;
  const rawSpeed = searchParams.get("speed");
  const speed = rawSpeed ? Number.parseFloat(rawSpeed) : undefined;

  try {
    const result = await synthesizeNeuralSpeech({ text, engine: "kokoro", lang, voice, speed });
    return new Response(new Uint8Array(result.buffer), {
      status: 200,
      headers: {
        "Content-Type": result.mime,
        "Content-Length": String(result.buffer.byteLength),
        "Cache-Control": "public, max-age=3600",
        "X-TTS-Engine": result.engineUsed,
        "X-TTS-Cache": result.cached ? "HIT" : "MISS",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "TTS synthesis failed";
    return Response.json({ error: message }, { status: 503 });
  }
}

export async function POST(req: Request) {
  let body: {
    text?: string;
    lang?: string;
    voice?: string;
    speed?: number;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const text = (body.text || "").trim();
  if (!text) {
    return Response.json({ error: "Missing text" }, { status: 400 });
  }
  if (text.length > 240) {
    return Response.json({ error: "Text exceeds 240 characters" }, { status: 400 });
  }

  try {
    const result = await synthesizeNeuralSpeech({
      text,
      engine: "kokoro",
      lang: parseLang(body.lang),
      voice: body.voice?.trim() || undefined,
      speed: typeof body.speed === "number" ? body.speed : undefined,
    });
    return new Response(new Uint8Array(result.buffer), {
      status: 200,
      headers: {
        "Content-Type": result.mime,
        "Content-Length": String(result.buffer.byteLength),
        "Cache-Control": "public, max-age=3600",
        "X-TTS-Engine": result.engineUsed,
        "X-TTS-Cache": result.cached ? "HIT" : "MISS",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "TTS synthesis failed";
    return Response.json({ error: message }, { status: 503 });
  }
}
