import { createToaster } from "@/components/panelui/toast";

/** Global PanelUI toast manager shared between React and non-React callers. */
export const appToaster = createToaster();

export type DeskToastOptions = {
  description?: string;
  duration?: number;
};

function addToast(
  type: "success" | "info" | "warning" | "destructive",
  title: string,
  options?: DeskToastOptions,
) {
  return appToaster.add({
    title,
    description: options?.description,
    type,
    timeout: options?.duration,
  });
}

/** Drop-in semantic toast helper backed by PanelUI Toast (`effect="timer"`). */
export const deskToast = {
  success: (title: string, options?: DeskToastOptions) =>
    addToast("success", title, options),
  error: (title: string, options?: DeskToastOptions) =>
    addToast("destructive", title, options),
  warning: (title: string, options?: DeskToastOptions) =>
    addToast("warning", title, options),
  info: (title: string, options?: DeskToastOptions) =>
    addToast("info", title, options),
};
