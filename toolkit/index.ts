import type { Toolkit } from "@assistant-ui/react";

import { forexToolkit } from "./forex";
import { planToolkit } from "./plan";

/** Merged client toolkit for all lab backend tools. */
export const labToolkit: Toolkit = {
  ...forexToolkit,
  ...planToolkit,
};
