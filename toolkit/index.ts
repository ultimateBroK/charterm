import type { Toolkit } from "@assistant-ui/react";

import { statsToolkit } from "./stats";
import { terminalToolkit } from "./terminal";
import { weatherToolkit } from "./weather";

/** Merged client toolkit for all lab backend tools. */
export const labToolkit: Toolkit = {
  ...weatherToolkit,
  ...statsToolkit,
  ...terminalToolkit,
};
