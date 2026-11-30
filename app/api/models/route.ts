import { PROVIDERS, type ModelInfo, type ProviderId } from "@/lib/ai/providers";


export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const providerParam = searchParams.get("provider") as ProviderId | null;
  if (!providerParam || !PROVIDERS[providerParam]) {
    return Response.json({ error: "Invalid provider" }, { status: 400 });
  }

  const provider = PROVIDERS[providerParam];
  if (!provider.modelsEndpoint) {
    return Response.json({ models: provider.models });
  }

  const authHeader = req.headers.get("authorization");
  const apiKey = authHeader ? authHeader.replace(/^Bearer\s+/i, "").trim() : "";

  // Cloud providers require an API key to query /v1/models; fallback to curated list
  if (!apiKey && providerParam !== "lmstudio") {
    return Response.json({ models: provider.models });
  }

  try {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (apiKey) {
      headers.Authorization = `Bearer ${apiKey}`;
    }

    const res = await fetch(provider.modelsEndpoint, {
      headers,
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    });

    if (!res.ok) {
      return Response.json({ models: provider.models });
    }

    const data = (await res.json()) as { data?: { id: string }[] };
    if (!Array.isArray(data.data)) {
      return Response.json({ models: provider.models });
    }

    const chatModels: ModelInfo[] = data.data
      .filter((m) => {
        if (!m || typeof m.id !== "string") return false;
        const id = m.id.toLowerCase();
        return (
          !id.includes("embedding") &&
          !id.includes("audio") &&
          !id.includes("tts") &&
          !id.includes("whisper") &&
          !id.includes("dall-e") &&
          !id.includes("moderation") &&
          !id.includes("babbage") &&
          !id.includes("davinci")
        );
      })
      .map((m) => {
        const lower = m.id.toLowerCase();
        const isVision =
          lower.includes("vision") ||
          lower.includes("vl") ||
          lower.includes("multimodal");
        return {
          id: m.id,
          name: m.id,
          reasoning:
            lower.includes("r1") ||
            lower.includes("reason") ||
            lower.includes("thinking") ||
            lower.includes("bonsai"),
          tools: true,
          ...(isVision ? { vision: true } : {}),
        };
      })
      .slice(0, 50);

    return Response.json({
      models: chatModels.length > 0 ? chatModels : provider.models,
    });
  } catch (error) {
    console.error(`[models] failed to fetch models for provider=${providerParam}`, error);
    return Response.json({ models: provider.models });
  }
}
