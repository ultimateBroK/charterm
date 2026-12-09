import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  DESK_SLASH_COMMANDS,
  isStandaloneSlashCommand,
  matchSlashCommand,
  resolveInstantSlashReply,
  slashCommandRoutingLines,
} from "./slash-commands";

describe("DESK_SLASH_COMMANDS unified registry", () => {
  it("defines 12 one-word unified slash commands matching the 12 tools", () => {
    assert.equal(DESK_SLASH_COMMANDS.length, 12);
    for (const cmd of DESK_SLASH_COMMANDS) {
      assert.match(cmd.command, /^\/[a-z]+$/, `Command must be single lowercase word: ${cmd.command}`);
    }

    const plan = DESK_SLASH_COMMANDS.find((c) => c.id === "plan");
    assert.ok(plan);
    assert.deepEqual(plan.aliases, ["/p"]);

    const propr = DESK_SLASH_COMMANDS.find((c) => c.id === "propr");
    assert.ok(propr);
    assert.equal(propr.requiresArgs, false);
  });

  it("matchSlashCommand resolves unified commands and rejects removed legacy commands", () => {
    assert.equal(matchSlashCommand("/plan XAUUSD")?.id, "plan");
    assert.equal(matchSlashCommand("/p EURUSD H1")?.id, "plan");
    assert.equal(matchSlashCommand("/smc GBPUSD")?.id, "smc");
    assert.equal(matchSlashCommand("/ict GBPUSD")?.id, "smc");
    assert.equal(matchSlashCommand("/score XAUUSD")?.id, "smc");
    assert.equal(matchSlashCommand("/scan XAUUSD EURUSD")?.id, "scan");
    assert.equal(matchSlashCommand("/compare XAUUSD EURUSD")?.id, "compare");
    assert.equal(matchSlashCommand("/price XAUUSD")?.id, "price");
    assert.equal(matchSlashCommand("/q XAUUSD")?.id, "price");
    assert.equal(matchSlashCommand("/cal week")?.id, "cal");
    assert.equal(matchSlashCommand("/news XAUUSD")?.id, "news");
    assert.equal(matchSlashCommand("/kz")?.id, "session");
    assert.equal(matchSlashCommand("/lot XAUUSD 2350 2340")?.id, "lot");
    assert.equal(matchSlashCommand("/propr")?.id, "propr");
    assert.equal(matchSlashCommand("/account journal")?.id, "account");

    // Legacy commands removed
    assert.equal(matchSlashCommand("/plan-news XAUUSD"), null);
    assert.equal(matchSlashCommand("/pn XAUUSD"), null);
    assert.equal(matchSlashCommand("/corr XAUUSD EURUSD"), null);
    assert.equal(matchSlashCommand("/web XAUUSD"), null);
    assert.equal(matchSlashCommand("non slash text"), null);
  });

  it("isStandaloneSlashCommand separates arg-required commands from zero-arg commands", () => {
    assert.equal(isStandaloneSlashCommand("/plan"), true);
    assert.equal(isStandaloneSlashCommand("/p"), true);
    assert.equal(isStandaloneSlashCommand("/p help"), true);
    assert.equal(isStandaloneSlashCommand("/plan XAUUSD"), false);
    assert.equal(isStandaloneSlashCommand("/p EURUSD"), false);

    // Zero-arg commands run directly unless user explicitly asks for help
    assert.equal(isStandaloneSlashCommand("/session"), false);
    assert.equal(isStandaloneSlashCommand("/cal"), false);
    assert.equal(isStandaloneSlashCommand("/scan"), false);
    assert.equal(isStandaloneSlashCommand("/propr"), false);
    assert.equal(isStandaloneSlashCommand("/account"), false);
    assert.equal(isStandaloneSlashCommand("/propr help"), true);
    assert.equal(isStandaloneSlashCommand("hello world"), false);
  });

  it("resolveInstantSlashReply returns zero-token responses for /help and standalone arg commands", () => {
    const helpVi = resolveInstantSlashReply("/help", "vi");
    assert.ok(helpVi?.includes("/propr"));
    assert.ok(helpVi?.includes("/scan"));
    assert.ok(helpVi?.includes("/account"));
    assert.ok(helpVi?.includes("/cal"));

    const planBare = resolveInstantSlashReply("/plan", "vi");
    assert.ok(planBare?.includes("/plan XAUUSD h1"));

    assert.equal(resolveInstantSlashReply("/plan XAUUSD", "vi"), null);
    assert.equal(resolveInstantSlashReply("/propr", "vi"), null);
    assert.equal(resolveInstantSlashReply("/cal", "vi"), null);
    assert.equal(resolveInstantSlashReply("/session", "vi"), null);
  });

  it("slashCommandRoutingLines renders every command cleanly", () => {
    const lines = slashCommandRoutingLines();
    for (const cmd of DESK_SLASH_COMMANDS) {
      assert.ok(lines.includes(cmd.command));
    }
  });
});
