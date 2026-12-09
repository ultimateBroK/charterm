import type { Toolkit } from "@assistant-ui/react";

import { forexToolkit } from "./forex";

/** Merged client toolkit for all lab backend tools. */
export const labToolkit: Toolkit = {
  ...forexToolkit,
};
