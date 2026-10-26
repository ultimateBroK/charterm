"use client";

import React, { memo } from "react";
import { CollapsibleToolWrapper } from "./collapsible-tool-wrapper";
import { useI18n } from "@/lib/i18n";
import { ErrorCard, LoadingRow } from "@/toolkit/forex/common";

export interface CreateToolRendererOptions<TData = any, TArgs = any> {
  title: (ctx: { isVi: boolean; data?: TData; args?: TArgs }) => string;
  badge?: (ctx: { isVi: boolean; data?: TData; args?: TArgs }) => string;
  loadingMessage: (ctx: { isVi: boolean; args?: TArgs }) => string;
  render: (ctx: { data: TData; isVi: boolean; args?: TArgs }) => React.ReactNode;
}

/**
 * Higher-Order Component to eliminate repetitive 35-line wrappers across AI tool renderers.
 * Standardizes:
 * - Loading indicator with localized message
 * - Error card display on error responses
 * - Completed state with CollapsibleToolWrapper
 * - Consistent language switching (vi/en)
 */
export function createToolRenderer<TData = any, TArgs = any>(
  options: CreateToolRendererOptions<TData, TArgs>,
) {
  return memo(function ToolRenderer({
    result,
    status,
    args,
  }: {
    result?: unknown;
    status?: { type: string };
    args?: TArgs;
  }) {
    const { locale } = useI18n();
    const isVi = locale === "vi";
    const isRunning = status?.type === "running" || result == null;

    const data = (
      typeof result === "object" && result !== null ? result : undefined
    ) as TData | undefined;

    const title = options.title({ isVi, data, args });
    const badge = options.badge
      ? options.badge({ isVi, data, args })
      : undefined;

    if (isRunning) {
      return (
        <CollapsibleToolWrapper
          title={title}
          badge={badge ?? (isVi ? "Đang xử lý" : "Processing")}
          status="running"
        >
          <LoadingRow label={options.loadingMessage({ isVi, args })} />
        </CollapsibleToolWrapper>
      );
    }

    if (
      result &&
      typeof result === "object" &&
      "error" in result &&
      typeof result.error === "string"
    ) {
      return (
        <CollapsibleToolWrapper
          title={title}
          badge={isVi ? "Lỗi" : "Error"}
          status="error"
        >
          <ErrorCard message={result.error} />
        </CollapsibleToolWrapper>
      );
    }

    return (
      <CollapsibleToolWrapper
        title={title}
        badge={badge}
        status="complete"
      >
        {options.render({ data: data as TData, isVi, args })}
      </CollapsibleToolWrapper>
    );
  });
}
