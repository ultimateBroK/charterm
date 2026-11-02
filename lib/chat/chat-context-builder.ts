import { SYSTEM_PROMPT } from "@/lib/ai/prompts";
import { buildDynamicContext, formatSessionNowLine } from "@/lib/ai/prompts/dynamic-context";
import { buildLivePriceSnapshot } from "@/lib/ai/prompts/live-price-snapshot";
import { buildChatAnalysisContext } from "@/lib/ai/prompts/chat-analysis-context";
import { loadUpcomingHighImpactNewsLine } from "@/lib/ai/prompts/upcoming-news";
import { buildSessionNow } from "@/lib/desk/session-now";
import { getSymbolMemoryBrief, detectSymbolFromText } from "@/lib/memory/trade-memory";
import { getPatternStatsBrief } from "@/lib/memory/pattern-engine";
import { getAssetProfileBrief } from "@/lib/memory/asset-profiles";
import { SWARM_COMMITTEE_SYSTEM_PROMPT } from "@/lib/ai/prompts/swarm-committee";

export async function buildChatSystemPrompt(
  lastUserText: string,
  supportsTools: boolean,
  clientSystem?: string,
): Promise<string> {
  const now = new Date();

  const [priceSnapshotText, newsLine, chatAnalysisText] = await Promise.all([
    buildLivePriceSnapshot(lastUserText),
    loadUpcomingHighImpactNewsLine(now),
    buildChatAnalysisContext({ userText: lastUserText, supportsTools }),
  ]);

  const detectedSym = detectSymbolFromText(lastUserText);
  const tradeMemoryBrief = detectedSym ? getSymbolMemoryBrief(detectedSym) : null;
  const patternStatsBrief = detectedSym ? getPatternStatsBrief(detectedSym) : null;
  const assetProfileBrief = detectedSym ? getAssetProfileBrief(detectedSym) : null;

  const dynamicContext = buildDynamicContext(now, {
    priceSnapshot: priceSnapshotText,
    killzonesLine: formatSessionNowLine(buildSessionNow(now)),
    newsLine,
    tradeMemoryBrief,
    patternStatsBrief,
    assetProfileBrief,
    clientSystem,
  });
  const isSwarmRequested =
    /\b(swarm|hội đồng|committee|desk\s*swarm|4\s*chuyên viên|4\s*agent)\b/i.test(lastUserText) ||
    Boolean(clientSystem && /swarm/i.test(clientSystem));
  const swarmPrompt = isSwarmRequested ? `\n\n${SWARM_COMMITTEE_SYSTEM_PROMPT}` : "";

  return `${SYSTEM_PROMPT}\n\n${dynamicContext}${chatAnalysisText ? `\n\n${chatAnalysisText}` : ""}${swarmPrompt}`;
}
