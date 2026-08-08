import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  DESK_SLASH_COMMANDS,
  isStandaloneSlashCommand,
  matchSlashCommand,
} from "./slash-commands";

describe("DESK_SLASH_COMMANDS registry", () => {
  it("defines all major trading desk slash commands with aliases", () => {
    assert.ok(DESK_SLASH_COMMANDS.length >= 10);
    const planNews = DESK_SLASH_COMMANDS.find((c) => c.id === "plan-news");
    assert.ok(planNews);
    assert.equal(planNews.command, "/plan-news");
    assert.ok(planNews.aliases.includes("/pn"));
    assert.ok(planNews.aliases.includes("/macro"));
  });

  it("matchSlashCommand resolves command and aliases accurately", () => {
    assert.equal(matchSlashCommand("/plan-news XAUUSD")?.id, "plan-news");
    assert.equal(matchSlashCommand("/pn XAUUSD")?.id, "plan-news");
    assert.equal(matchSlashCommand("/macro XAUUSD")?.id, "plan-news");
    assert.equal(matchSlashCommand("/plan-forecast XAUUSD")?.id, "plan-forecast");
    assert.equal(matchSlashCommand("/pf XAUUSD")?.id, "plan-forecast");
    assert.equal(matchSlashCommand("/pfcast EURUSD")?.id, "plan-forecast");
    assert.equal(matchSlashCommand("/p EURUSD H1")?.id, "plan");
    assert.equal(matchSlashCommand("/fc BTCUSD")?.id, "forecast");
    assert.equal(matchSlashCommand("/ict GBPUSD")?.id, "smc");
    assert.equal(matchSlashCommand("/cal week")?.id, "news");
    assert.equal(matchSlashCommand("/kz")?.id, "session");
    assert.equal(matchSlashCommand("non slash text"), null);
  });

  it("isStandaloneSlashCommand identifies empty slash commands without symbol/args", () => {
    assert.equal(isStandaloneSlashCommand("/plan-news"), true);
    assert.equal(isStandaloneSlashCommand("/pn"), true);
    assert.equal(isStandaloneSlashCommand("/pn help"), true);
    assert.equal(isStandaloneSlashCommand("/forecast"), true);
    assert.equal(isStandaloneSlashCommand("/fc"), true);
    assert.equal(isStandaloneSlashCommand("/plan-news XAUUSD"), false);
    assert.equal(isStandaloneSlashCommand("/pn EURUSD"), false);
    assert.equal(isStandaloneSlashCommand("hello world"), false);
  });
});
