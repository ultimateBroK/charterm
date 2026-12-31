"use client";

import React, { memo } from "react";
import { CollapsibleToolWrapper } from "./collapsible-tool-wrapper";
import { useI18n } from "@/lib/i18n";
import { ErrorCard, LoadingRow } from "@/toolkit/forex/common";

export interface CreateToolRendererOptions<TData = Record<string, unknown>, TArgs = Record<string, unknown>> {
  title: (ctx: { isVi: boolean; data?: TData; args?: TArgs }) => string;
  badge?: (ctx: { isVi: boolean; data?: TData; args?: TArgs }) => string | undefined;
  loadingMessage: (ctx: { isVi: boolean; args?: TArgs }) => string;
  render: (ctx: { data: TData; isVi: boolean; args?: TArgs }) => React.ReactNode;
}

type ToolProps<TArgs> = {
  result?: unknown;
  status?: { type: string };
  isError?: boolean;
  args?: TArgs;
};

export function getToolError(result: unknown) {
  if (result && typeof result === "object" && "error" in result && typeof result.error === "string") {
    return result.error.trim();
  }
}

// Isolate malformed historical payloads to their own row, including failures in child panels.
class ToolBoundary extends React.Component<{
  result: unknown;
  fallback: React.ReactNode;
  children: React.ReactNode;
}> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidUpdate(prev: Readonly<typeof this.props>) {
    if (this.state.failed && prev.result !== this.props.result) this.setState({ failed: false });
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export function createToolRenderer<TData = Record<string, unknown>, TArgs = Record<string, unknown>>(
  options: CreateToolRendererOptions<TData, TArgs>,
) {
  function ToolRow({ result, status, args, isError }: ToolProps<TArgs>) {
    const { locale } = useI18n();
    const isVi = locale === "vi";
    const data = result && typeof result === "object" && !Array.isArray(result)
      ? result as TData : undefined;
    const title = options.title({ isVi, data, args });
    const error = getToolError(result);
    if (error || isError || status?.type === "incomplete") {
      const message = error || (typeof result === "string" && result) ||
        (isVi ? "Lượt gọi đã dừng trước khi hoàn tất." : "The tool stopped before completing.");
      return (
        <CollapsibleToolWrapper title={title} badge={isVi ? "Lỗi" : "Failed"} status="error">
          <ErrorCard message={message} />
        </CollapsibleToolWrapper>
      );
    }

    if (status?.type === "running" || (!status && result === undefined)) {
      return (
        <CollapsibleToolWrapper title={title} status="running">
          <LoadingRow label={options.loadingMessage({ isVi, args })} showIndicator={false} />
        </CollapsibleToolWrapper>
      );
    }

    const waiting = status?.type === "requires-action";
    const content = !waiting && data && Object.keys(data).length
      ? options.render({ data, isVi, args }) : null;
    if (content == null) {
      const badge = waiting ? (isVi ? "Chờ xác nhận" : "Action needed") : (isVi ? "Thiếu dữ liệu" : "Unavailable");
      return (
        <CollapsibleToolWrapper title={title} badge={badge} status="unavailable">
          <p className="text-xs text-muted-foreground">
            {waiting ? badge : (isVi ? "Không đủ dữ liệu để hiển thị kết quả." : "Insufficient data to display this result.")}
          </p>
        </CollapsibleToolWrapper>
      );
    }

    return (
      <CollapsibleToolWrapper title={title} badge={options.badge?.({ isVi, data, args })}>
        {content}
      </CollapsibleToolWrapper>
    );
  }

  return memo(function ToolRenderer(props: ToolProps<TArgs>) {
    const { locale } = useI18n();
    const fallback = <ErrorCard message={locale === "vi" ? "Không đọc được kết quả công cụ." : "Could not display this tool result."} />;
    return (
      <ToolBoundary result={props.result} fallback={fallback}>
        <ToolRow {...props} />
      </ToolBoundary>
    );
  });
}
