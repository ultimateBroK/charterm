import { clsx, createTV, extendTailwindMerge } from "tailwind-variants/config";

export const CHARTERM_TW_MERGE_CONFIG = {
  extend: {
    classGroups: {
      "font-size": [
        {
          text: [
            "micro",
            "caption",
            "body",
            "heading",
            "kpi-sm",
            "kpi-sub",
            "kpi-hero",
          ],
        },
      ],
    },
  },
};

const mergeClasses = extendTailwindMerge(CHARTERM_TW_MERGE_CONFIG);

export function cn(...inputs: Parameters<typeof clsx>): string {
  return mergeClasses(clsx(...inputs));
}

export const tv = createTV({ twMergeConfig: CHARTERM_TW_MERGE_CONFIG });
