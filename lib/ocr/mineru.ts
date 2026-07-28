export interface MinerUResult {
  success: boolean;
  markdown: string;
  error?: string | null;
}

const MINERU_SERVER_URL =
  process.env.MINERU_SERVICE_URL || "http://127.0.0.1:8020/parse";

/**
 * Sends a base64 encoded image or data URL to local MinerU OCR service.
 */
export async function parseImageWithMinerU(
  imageBase64: string,
): Promise<MinerUResult> {
  try {
    const response = await fetch(MINERU_SERVER_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        image_base64: imageBase64,
      }),
      signal: AbortSignal.timeout(60000), // 60s timeout
    });

    if (!response.ok) {
      const errText = await response.text();
      return {
        success: false,
        markdown: "",
        error: `MinerU server returned status ${response.status}: ${errText}`,
      };
    }

    const data = (await response.json()) as {
      success: boolean;
      markdown: string;
      error?: string | null;
    };

    return {
      success: data.success ?? false,
      markdown: data.markdown ?? "",
      error: data.error,
    };
  } catch (err: any) {
    console.warn("[MinerU Client] Unable to parse image via MinerU server:", err?.message || err);
    return {
      success: false,
      markdown: "",
      error: err?.message || "MinerU service unavailable",
    };
  }
}
