import type { Toolkit } from "@assistant-ui/react";

import { forexToolkit } from "./forex";
import { planToolkit } from "./plan";
import { statsToolkit } from "./stats";
import { terminalToolkit } from "./terminal";

/** Merged client toolkit for all lab backend tools. */
export const labToolkit: Toolkit = {
  ...statsToolkit,
  ...terminalToolkit,
  ...forexToolkit,
  ...planToolkit,
};
