import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import {
  PageTransitionStage,
  SubtabTransitionStage,
} from "./page-transition-stage";

describe("PageTransitionStage & SubtabTransitionStage", () => {
  it("renders SSR initial frame in idle state with zero entrance animation and no will-change leak", () => {
    const html = renderToString(
      <PageTransitionStage pathname="/">
        <div>Terminal Content</div>
      </PageTransitionStage>,
    );
    expect(html).toContain('data-page-transition="terminal"');
    expect(html).toContain('data-transition-direction="none"');
    expect(html).toContain('data-transition-state="idle"');
    expect(html).not.toContain("charterm-page-enter-");
    expect(html).not.toContain("will-change");
    expect(html).toContain("Terminal Content");
  });

  it("maps /chat/$threadId to stable ai hub key without remounting", () => {
    const html = renderToString(
      <PageTransitionStage pathname="/chat/thread-abc">
        <div>Chat Thread</div>
      </PageTransitionStage>,
    );
    expect(html).toContain('data-page-transition="ai"');
    expect(html).toContain('data-transition-state="idle"');
  });

  it("renders SubtabTransitionStage idle on initial SSR paint", () => {
    const html = renderToString(
      <SubtabTransitionStage tabKey="sessions" order={["sessions", "calendar", "correlation"]}>
        <div>Sessions View</div>
      </SubtabTransitionStage>,
    );
    expect(html).toContain('data-subtab-transition="sessions"');
    expect(html).toContain('data-transition-direction="none"');
    expect(html).toContain('data-transition-state="idle"');
    expect(html).not.toContain("charterm-subtab-enter-");
  });

  it("maps /blog and /blog/$slug to stable blog hub key without remounting stage", () => {
    const indexHtml = renderToString(
      <PageTransitionStage pathname="/blog">
        <div>Blog Hub</div>
      </PageTransitionStage>,
    );
    const postHtml = renderToString(
      <PageTransitionStage pathname="/blog/market-structure">
        <div>Blog Post</div>
      </PageTransitionStage>,
    );
    expect(indexHtml).toContain('data-page-transition="blog"');
    expect(postHtml).toContain('data-page-transition="blog"');
  });
});
