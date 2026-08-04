import "jsr:@std/dotenv/load";

const API_KEY = Deno.env.get("QWEN_API_KEY") || Deno.env.get("ALIYUN_API_KEY") || "";
const BASE_URL = "https://token-plan.ap-southeast-1.maas.aliyuncs.com/compatible-mode/v1";

if (!API_KEY) {
  console.error("❌ Missing QWEN_API_KEY in environment or .env.local!");
  Deno.exit(1);
}

const PROMPT = "Các bài viết phân tích kỹ thuật nhận định như nào về hướng đi sắp tới của Vàng?";

const TOOLS = [
  {
    type: "function",
    function: {
      name: "forex_web_analysis",
      description: "Fetches, aggregates, and summarizes external market news, macroeconomic policy news, and technical forecasts across 20 major Forex portals.",
      parameters: {
        type: "object",
        properties: {
          partition: {
            type: "string",
            enum: ["all", "analysis", "hot_news"],
            description: "Partition filter: all | analysis (technical/fundamental portals) | hot_news (flash news)"
          },
          symbol: {
            type: "string",
            description: "Asset symbol to filter e.g. XAUUSD, EURUSD"
          },
          category: {
            type: "string",
            enum: ["all", "technical", "fundamental"],
            description: "Category filter: all | technical | fundamental"
          },
          keyword: {
            type: "string",
            description: "Optional search keyword"
          },
          limit: {
            type: "number",
            description: "Max articles (default 25)"
          }
        }
      }
    }
  },
  {
    type: "function",
    function: {
      name: "analyze_forex",
      description: "Technical indicator analysis on Forex/Commodity symbol.",
      parameters: {
        type: "object",
        properties: {
          symbol: { type: "string", description: "e.g. XAUUSD" },
          timeframe: { type: "string", description: "e.g. h1, h4, d1" }
        },
        required: ["symbol"]
      }
    }
  }
];

// Test both streaming and non-streaming to extract usage stats accurately
async function testModelDetailed(modelName: string, stream = false) {
  const startTime = performance.now();
  let firstTokenTime: number | null = null;
  let fullContent = "";
  let toolCalls: any[] = [];
  let finishReason = "";
  let usage: any = null;

  const payload = {
    model: modelName,
    messages: [
      {
        role: "system",
        content: "Bạn là trợ lý AI chuyên về giao dịch Forex & Vàng (XAUUSD). Khi người dùng hỏi về bài viết nhận định hay tin tức, hãy dùng công cụ forex_web_analysis để tra cứu dữ liệu thực tế."
      },
      {
        role: "user",
        content: PROMPT
      }
    ],
    tools: TOOLS,
    stream: stream,
    ...(stream ? { stream_options: { include_usage: true } } : {})
  };

  try {
    const response = await fetch(`${BASE_URL}/chat/completions`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const errText = await response.text();
      return { model: modelName, ok: false, error: errText, status: response.status };
    }

    if (!stream) {
      const data = await response.json();
      const endTime = performance.now() - startTime;
      const choice = data.choices?.[0];
      const message = choice?.message;
      toolCalls = message?.tool_calls || [];
      fullContent = message?.content || "";
      finishReason = choice?.finish_reason || "";
      usage = data.usage;

      return {
        model: modelName,
        mode: "non-stream",
        ok: true,
        ttft: endTime, // non-stream TTFT is total time
        totalTime: endTime,
        toolCalls,
        content: fullContent,
        finishReason,
        usage
      };
    }

    // Stream mode
    const reader = response.body?.getReader();
    if (!reader) throw new Error("No readable stream");

    const decoder = new TextDecoder();
    let buffer = "";
    const pendingToolCalls: Record<number, { id: string; name: string; args: string }> = {};

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value, { stream: true });
      buffer += chunk;

      if (firstTokenTime === null && chunk.length > 0) {
        firstTokenTime = performance.now() - startTime;
      }

      const lines = buffer.split("\n");
      buffer = lines.pop() || "";

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith(":") || trimmed === "data: [DONE]") continue;

        if (trimmed.startsWith("data: ")) {
          try {
            const parsed = JSON.parse(trimmed.slice(6));
            if (parsed.usage) usage = parsed.usage;

            const delta = parsed.choices?.[0]?.delta;
            const finish = parsed.choices?.[0]?.finish_reason;
            if (finish) finishReason = finish;

            if (delta?.content) fullContent += delta.content;

            if (delta?.tool_calls) {
              for (const tc of delta.tool_calls) {
                const idx = tc.index ?? 0;
                if (!pendingToolCalls[idx]) {
                  pendingToolCalls[idx] = {
                    id: tc.id || "",
                    name: tc.function?.name || "",
                    args: tc.function?.arguments || ""
                  };
                } else {
                  if (tc.id) pendingToolCalls[idx].id = tc.id;
                  if (tc.function?.name) pendingToolCalls[idx].name += tc.function.name;
                  if (tc.function?.arguments) pendingToolCalls[idx].args += tc.function.arguments;
                }
              }
            }
          } catch {}
        }
      }
    }

    const endTime = performance.now() - startTime;
    toolCalls = Object.values(pendingToolCalls).map(tc => {
      let parsedArgs = tc.args;
      try { parsedArgs = JSON.parse(tc.args); } catch {}
      return { id: tc.id, function: { name: tc.name, arguments: parsedArgs } };
    });

    return {
      model: modelName,
      mode: "stream",
      ok: true,
      ttft: firstTokenTime,
      totalTime: endTime,
      toolCalls,
      content: fullContent,
      finishReason,
      usage
    };
  } catch (err: any) {
    return { model: modelName, ok: false, error: err.message };
  }
}

async function main() {
  console.log("==================================================");
  console.log("📊 METRICS & TOKEN USAGE BENCHMARK");
  console.log("==================================================");
  console.log(`Endpoint: ${BASE_URL}\n`);

  const models = ["deepseek-v4-flash-0731", "qwen3.8-max"];

  for (const model of models) {
    console.log(`\n🔍 --------------------------------------------------`);
    console.log(`Mô hình: ${model}`);
    console.log(`--------------------------------------------------`);

    // Stream test
    const streamRes = await testModelDetailed(model, true);
    // Non-stream test for full token usage metadata
    const nonStreamRes = await testModelDetailed(model, false);

    console.log(`⚡ STREAMING METRICS:`);
    console.log(`   • TTFT (Time to First Token): ${streamRes.ttft ? Math.round(streamRes.ttft) + ' ms' : 'N/A'}`);
    console.log(`   • Total Duration (Tổng thời gian sinh Tool Call): ${streamRes.totalTime ? Math.round(streamRes.totalTime) + ' ms' : 'N/A'}`);
    console.log(`   • Tool Calls Generated (${streamRes.toolCalls?.length || 0}): ${JSON.stringify(streamRes.toolCalls, null, 2)}`);
    console.log(`   • Intro Content: "${streamRes.content || '(Không có)'}"`);

    console.log(`\n📈 NON-STREAMING & TOKEN USAGE:`);
    console.log(`   • Total Response Time: ${nonStreamRes.totalTime ? Math.round(nonStreamRes.totalTime) + ' ms' : 'N/A'}`);
    if (nonStreamRes.usage) {
      console.log(`   • Prompt Tokens: ${nonStreamRes.usage.prompt_tokens ?? 'N/A'}`);
      console.log(`   • Completion Tokens: ${nonStreamRes.usage.completion_tokens ?? 'N/A'}`);
      console.log(`   • Total Tokens: ${nonStreamRes.usage.total_tokens ?? 'N/A'}`);
      if (nonStreamRes.usage.completion_tokens_details) {
        console.log(`   • Reasoning/Thinking Tokens: ${nonStreamRes.usage.completion_tokens_details.reasoning_tokens ?? 0}`);
      }
    } else {
      console.log(`   • Usage metadata: Not returned by server endpoint.`);
    }
  }
}

main();
