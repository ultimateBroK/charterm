import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  STATIC_SYSTEM_PROMPT,
  getImmutableSystemPrompt,
  assembleDynamicRequestContext,
  injectTrailingRequestContext,
  buildChatSystemPrompt,
} from "./chat-context-builder";
import { SYSTEM_PROMPT } from "@/lib/ai/prompts";
import { SWARM_COMMITTEE_SYSTEM_PROMPT } from "@/lib/ai/prompts/swarm-committee";
import type { UIMessage } from "ai";

describe("DeepSeek KV-Cache Prefix Stabilization", () => {
  it("anchors system prompt at byte 0 with immutable prefix", () => {
    const prompt1 = getImmutableSystemPrompt();
    const prompt2 = getImmutableSystemPrompt();

    assert.equal(prompt1, prompt2, "System prompt must be 100% byte-for-byte identical across calls");
    assert.ok(prompt1.startsWith(SYSTEM_PROMPT), "System prompt must start with SYSTEM_PROMPT at byte 0");
    assert.ok(prompt1.includes(SWARM_COMMITTEE_SYSTEM_PROMPT), "Must include SWARM_COMMITTEE_SYSTEM_PROMPT statically");
    assert.equal(STATIC_SYSTEM_PROMPT, prompt1);
  });

  it("legacy buildChatSystemPrompt returns the static immutable system prompt", async () => {
    const prompt = await buildChatSystemPrompt("EURUSD", true, "custom client system");
    assert.equal(prompt, STATIC_SYSTEM_PROMPT, "Legacy builder must return the static prefix without dynamic date injection");
  });

  it("assembles volatile runtime facts into trailing user context block", async () => {
    const trailingContext = await assembleDynamicRequestContext({
      lastUserText: "Phân tích EURUSD khung M15",
      supportsTools: true,
      deskMode: "solo",
    });

    assert.ok(trailingContext.includes("[CONTEXT: REQUEST_METADATA]"), "Must wrap metadata in context tag");
    assert.ok(trailingContext.includes("[/CONTEXT]"), "Must close context tag");
    assert.ok(trailingContext.includes("MT5"), "Must include MT5 server or market time context");
  });

  it("includes swarm committee directive in trailing context when requested without mutating system prompt", async () => {
    const soloContext = await assembleDynamicRequestContext({
      lastUserText: "Phân tích EURUSD",
      supportsTools: true,
      deskMode: "solo",
    });
    const swarmContext = await assembleDynamicRequestContext({
      lastUserText: "Phân tích EURUSD",
      supportsTools: true,
      deskMode: "swarm",
    });

    assert.ok(!soloContext.includes("TRADING DESK SWARM COMMITTEE ACTIVE"));
    assert.ok(swarmContext.includes("TRADING DESK SWARM COMMITTEE ACTIVE"));
    assert.equal(
      getImmutableSystemPrompt(),
      STATIC_SYSTEM_PROMPT,
      "System prompt remains completely untouched when swarm mode is toggled",
    );
  });

  it("injects trailing context only into the active (last) user message, freezing prior history", () => {
    const history: UIMessage[] = [
      {
        id: "msg-1",
        role: "user",
        content: "Turn 1: Phân tích EURUSD",
        parts: [{ type: "text", text: "Turn 1: Phân tích EURUSD" }],
      },
      {
        id: "msg-2",
        role: "assistant",
        content: "Turn 1 response: EURUSD đang giảm",
        parts: [{ type: "text", text: "Turn 1 response: EURUSD đang giảm" }],
      },
      {
        id: "msg-3",
        role: "user",
        content: "Turn 2: Tính khối lượng lot vào lệnh",
        parts: [{ type: "text", text: "Turn 2: Tính khối lượng lot vào lệnh" }],
      },
    ];

    const trailingContext = "\n\n[CONTEXT: REQUEST_METADATA]\nTimestamp: 2026-03-31T04:00:00Z\n[/CONTEXT]";
    const updated = injectTrailingRequestContext(history, trailingContext);

    // Turn 1 user message MUST NOT change
    const turn1User = updated[0];
    const turn1UserPart = turn1User.parts?.[0];
    assert.equal(typeof turn1UserPart === "object" && turn1UserPart !== null && "text" in turn1UserPart ? turn1UserPart.text : "", "Turn 1: Phân tích EURUSD");
    assert.equal(turn1User.content, "Turn 1: Phân tích EURUSD");

    // Turn 1 assistant response MUST NOT change
    assert.equal(updated[1].content, "Turn 1 response: EURUSD đang giảm");

    // Turn 2 (latest user message) MUST receive trailing context
    const turn2User = updated[2];
    assert.ok(turn2User.content.includes(trailingContext));
    const turn2Part = turn2User.parts?.[0];
    assert.ok(
      typeof turn2Part === "object" && turn2Part !== null && "text" in turn2Part && typeof turn2Part.text === "string"
        ? turn2Part.text.includes("[CONTEXT: REQUEST_METADATA]")
        : false,
    );
  });

  it("preserves KV cache prefix > 80% across consecutive multi-turn queries", async () => {
    const sysPrompt = getImmutableSystemPrompt();

    // Turn 1
    const turn1Trailing = await assembleDynamicRequestContext({
      lastUserText: "Phân tích EURUSD",
      supportsTools: true,
    });
    const turn1Messages: UIMessage[] = [
      {
        id: "m1",
        role: "user",
        content: "Phân tích EURUSD",
        parts: [{ type: "text", text: "Phân tích EURUSD" }],
      },
    ];
    const turn1WithCtx = injectTrailingRequestContext(turn1Messages, turn1Trailing);
    const turn1AssistantText = "EURUSD M15 đang giảm, vùng sell 1.0850, SL 1.0880.";
    const turn1Assistant: UIMessage = {
      id: "m2",
      role: "assistant",
      content: turn1AssistantText,
      parts: [{ type: "text", text: turn1AssistantText }],
    };

    // Full prompt tokens representation for Turn 1
    const turn1FullPrompt = `${sysPrompt}\n\n${turn1WithCtx[0].content}\n\n${turn1Assistant.content}`;

    // Turn 2
    const turn2Trailing = await assembleDynamicRequestContext({
      lastUserText: "Tính lot với SL 30 pips",
      supportsTools: true,
    });
    const turn2Messages: UIMessage[] = [
      turn1WithCtx[0], // Frozen Turn 1 user message
      turn1Assistant,  // Frozen Turn 1 assistant message
      {
        id: "m3",
        role: "user",
        content: "Tính lot với SL 30 pips",
        parts: [{ type: "text", text: "Tính lot với SL 30 pips" }],
      },
    ];
    const turn2WithCtx = injectTrailingRequestContext(turn2Messages, turn2Trailing);

    // Turn 2 prefix includes system prompt + Turn 1 User + Turn 1 Assistant
    const turn2Prefix = `${sysPrompt}\n\n${turn2WithCtx[0].content}\n\n${turn2WithCtx[1].content}`;
    const turn2FullPrompt = `${turn2Prefix}\n\n${turn2WithCtx[2].content}`;

    // Verify prefix matching
    assert.ok(
      turn2FullPrompt.startsWith(turn1FullPrompt),
      "Turn 2 prompt MUST start with the exact identical byte prefix of Turn 1",
    );

    const prefixLength = turn1FullPrompt.length;
    const totalTurn2Length = turn2FullPrompt.length;
    const cacheHitRatio = prefixLength / totalTurn2Length;

    // Cache hit ratio must comfortably exceed 80%
    assert.ok(
      cacheHitRatio > 0.8,
      `Expected prefix cache hit ratio > 80%, got ${(cacheHitRatio * 100).toFixed(2)}%`,
    );
  });
});
