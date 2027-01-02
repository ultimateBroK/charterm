import { describe, expect, it } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { SaveStatusBadge } from "./save-status-badge";

describe("SaveStatusBadge", () => {
  it("renders nothing when idle", () => {
    expect(renderToStaticMarkup(<SaveStatusBadge status="idle" />)).toBe("");
  });

  it("renders saving state with aria status and scope", () => {
    const html = renderToStaticMarkup(
      <SaveStatusBadge status="saving" scopeLabel="DB" isVi />,
    );
    expect(html).toContain('role="status"');
    expect(html).toContain('data-save-status="saving"');
    expect(html).toContain("Đang lưu DB...");
  });

  it("renders saved state in English", () => {
    const html = renderToStaticMarkup(
      <SaveStatusBadge status="saved" scopeLabel="server" isVi={false} />,
    );
    expect(html).toContain('data-save-status="saved"');
    expect(html).toContain("Saved server");
  });

  it("renders error alert with retry button when onRetry is provided", () => {
    const html = renderToStaticMarkup(
      <SaveStatusBadge
        status="error"
        error="HTTP 500"
        scopeLabel="DB"
        isVi
        onRetry={() => {}}
      />,
    );
    expect(html).toContain('role="alert"');
    expect(html).toContain('data-save-status="error"');
    expect(html).toContain("Lỗi lưu DB");
    expect(html).toContain("Thử lại");
    expect(html).toContain("HTTP 500");
  });
});
