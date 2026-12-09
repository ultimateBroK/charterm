import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { DESK_SLASH_COMMANDS } from "@/lib/desk/slash-commands";
import {
  filterSlashCommands,
  shouldShowSlashMenu,
  slashMenuQuery,
} from "./slash-menu-state";

const ids = (input: string) => filterSlashCommands(input).map((c) => c.id);

describe("slashMenuQuery", () => {
  it("reads the bare command token", () => {
    assert.equal(slashMenuQuery("/"), "");
    assert.equal(slashMenuQuery("/se"), "se");
    assert.equal(slashMenuQuery("/PLAN"), "plan");
  });

  it("returns null once arguments follow the command", () => {
    assert.equal(slashMenuQuery("/plan XAUUSD"), null);
    assert.equal(slashMenuQuery("/plan\n"), null);
  });

  it("returns null for the text the menu itself inserted (/cmd + trailing space)", () => {
    assert.equal(slashMenuQuery("/session "), null);
    assert.equal(slashMenuQuery("/help "), null);
  });

  it("returns null for plain prose", () => {
    assert.equal(slashMenuQuery(""), null);
    assert.equal(slashMenuQuery("hello"), null);
  });

  it("keeps the previous tolerance for leading padding", () => {
    assert.equal(slashMenuQuery("  /sm"), "sm");
  });
});

describe("shouldShowSlashMenu", () => {
  it("opens while typing a command token", () => {
    assert.equal(shouldShowSlashMenu("/", null), true);
    assert.equal(shouldShowSlashMenu("/s", null), true);
  });

  it("stays closed for the exact token dismissed with Escape", () => {
    assert.equal(shouldShowSlashMenu("/s", "/s"), false);
  });

  it("reopens as soon as the query changes after Escape", () => {
    assert.equal(shouldShowSlashMenu("/se", "/s"), true);
    assert.equal(shouldShowSlashMenu("/session", "/s"), true);
  });

  it("stays closed once the command carries arguments", () => {
    assert.equal(shouldShowSlashMenu("/plan XAUUSD", null), false);
    assert.equal(shouldShowSlashMenu("/help ", null), false);
  });

  it("stays closed for prose", () => {
    assert.equal(shouldShowSlashMenu("hello", null), false);
  });
});

describe("filterSlashCommands", () => {
  it("lists every command for a bare slash", () => {
    assert.equal(ids("/").length, DESK_SLASH_COMMANDS.length);
    assert.ok(ids("/").includes("plan"));
    assert.ok(ids("/").includes("propr"));
    assert.ok(ids("/").includes("scan"));
    assert.ok(ids("/").includes("account"));
  });

  it("matches command names", () => {
    assert.deepEqual(ids("/sess"), ["session"]);
    assert.deepEqual(ids("/help"), ["help"]);
  });

  it("matches aliases", () => {
    assert.ok(ids("/p").includes("plan"));
    assert.ok(ids("/ict").includes("smc"));
    assert.ok(ids("/score").includes("smc"));
    assert.ok(ids("/comp").includes("compare"));
    assert.ok(ids("/risk").includes("lot"));
    assert.ok(ids("/radar").includes("scan"));
    assert.ok(ids("/journal").includes("account"));
  });

  it("matches labels", () => {
    assert.ok(ids("/propr").includes("propr"));
    assert.ok(ids("/quan").includes("compare"));
    assert.ok(ids("/kinh").includes("cal"));
  });

  it("is empty when the input carries arguments or is not a command", () => {
    assert.deepEqual(ids("/plan XAUUSD"), []);
    assert.deepEqual(ids("hello"), []);
    assert.deepEqual(ids(""), []);
  });
});
