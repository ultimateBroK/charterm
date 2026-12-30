import type { ReactNode } from "react";
import { createToaster, type ToastData, type ToastType } from "@/components/panelui/toast";

/** Global PanelUI toast manager shared between React and non-React callers. */
export const appToaster = createToaster();

export type DeskToastOptions = {
  description?: ReactNode;
  duration?: number;
  badge?: ReactNode;
  action?: {
    label: string;
    onClick: () => void;
  };
  data?: ToastData;
};

function addToast(
  type: ToastType,
  title: string,
  options?: DeskToastOptions,
) {
  return appToaster.add({
    title,
    description: options?.description,
    type,
    timeout: type === "loading" && options?.duration === undefined ? 0 : options?.duration,
    actionProps: options?.action
      ? { children: options.action.label, onClick: options.action.onClick }
      : undefined,
    data: {
      ...(options?.data ?? {}),
      ...(options?.badge !== undefined ? { badge: options.badge } : {}),
    },
  });
}

/** Drop-in semantic toast helper backed by PanelUI Toast (`effect="timer"`). */
export const deskToast = {
  default: (title: string, options?: DeskToastOptions) =>
    addToast("default", title, options),
  success: (title: string, options?: DeskToastOptions) =>
    addToast("success", title, options),
  error: (title: string, options?: DeskToastOptions) =>
    addToast("destructive", title, options),
  warning: (title: string, options?: DeskToastOptions) =>
    addToast("warning", title, options),
  info: (title: string, options?: DeskToastOptions) =>
    addToast("info", title, options),
  loading: (title: string, options?: DeskToastOptions) =>
    addToast("loading", title, options),
  dismiss: (id?: string) => appToaster.close(id),
};
