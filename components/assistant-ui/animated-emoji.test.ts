import assert from "node:assert/strict";
import { describe, it } from "node:test";
import React from "react";

import {
  EMOJI_ANIMATION_MAP,
  enhanceTextWithAnimatedEmojis,
  enhanceChildrenWithAnimatedEmojis,
} from "./animated-emoji";

describe("animated-emoji", () => {
  it("has animation classes mapped for major trading emojis only", () => {
    assert.equal(EMOJI_ANIMATION_MAP["🟢"], "anim-emoji-pulse-green");
    assert.equal(EMOJI_ANIMATION_MAP["🔴"], "anim-emoji-pulse-red");
    assert.equal(EMOJI_ANIMATION_MAP["⚡"], "anim-emoji-flash");
    assert.equal(EMOJI_ANIMATION_MAP["📈"], "anim-emoji-up");
    assert.equal(EMOJI_ANIMATION_MAP["📉"], "anim-emoji-down");
    assert.equal(EMOJI_ANIMATION_MAP["🎯"], "anim-emoji-target");
    assert.equal(EMOJI_ANIMATION_MAP["⚠️"], "anim-emoji-shake");
    assert.equal(EMOJI_ANIMATION_MAP["🤖"], "anim-emoji-float");
    // Non-priority emojis should not be animated
    assert.equal(EMOJI_ANIMATION_MAP["🕒"], undefined);
    assert.equal(EMOJI_ANIMATION_MAP["⚪"], undefined);
  });

  it("leaves text without emojis unchanged", () => {
    assert.equal(enhanceTextWithAnimatedEmojis("Hello world"), "Hello world");
    assert.equal(enhanceTextWithAnimatedEmojis(""), "");
  });

  it("splits text with emojis into React nodes", () => {
    const result = enhanceTextWithAnimatedEmojis("🟢 BUY XAUUSD 🎯 Target 2350");
    assert.ok(Array.isArray(result));
    assert.ok(result.length >= 3);
  });
  it("renders grounding verified badge when [✓] is present", () => {
    const result = enhanceTextWithAnimatedEmojis("Entry 2642.50 [✓] - Live Tick");
    assert.ok(Array.isArray(result));
    assert.ok(result.length >= 3);
  });

  it("handles null / undefined children safely", () => {
    assert.equal(enhanceChildrenWithAnimatedEmojis(null), null);
    assert.equal(enhanceChildrenWithAnimatedEmojis(undefined), undefined);
  });
});
